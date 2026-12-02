import { rm } from 'node:fs/promises';
import path from 'node:path';
import tailwind from 'bun-plugin-tailwind';

/**
 * Собирает код Web Worker в минифицированную строку для запуска через Blob URL.
 */
async function compileWorkerToString(): Promise<string> {
  const workerPath = path.join(process.cwd(), 'src', 'workers', 'theory.worker.ts');
  const workerExists = await Bun.file(workerPath).exists();

  if (!workerExists) {
    return 'self.onmessage = () => {};';
  }

  const workerBuild = await Bun.build({
    entrypoints: Array.of(workerPath),
    minify: true,
    target: 'browser',
    format: 'iife',
  });

  if (!workerBuild.success) {
    throw new Error(`Ошибка сборки Web Worker: ${workerBuild.logs.join('\n')}`);
  }

  const artifact = workerBuild.outputs.at(0);
  if (!artifact) {
    throw new Error('Отсутствует выходной артефакт Web Worker');
  }

  return await artifact.text();
}

/**
 * Компилирует Tailwind CSS из src/index.css в минифицированную строку стилей.
 */
async function compileCssToString(): Promise<string> {
  const cssPath = path.join(process.cwd(), 'src', 'index.css');
  const cssBuild = await Bun.build({
    entrypoints: Array.of(cssPath),
    plugins: Array.of(tailwind),
    minify: true,
    target: 'browser',
  });

  if (!cssBuild.success) {
    throw new Error(`Ошибка сборки CSS: ${cssBuild.logs.join('\n')}`);
  }

  const parts: string[] = [];
  for (const output of cssBuild.outputs) {
    if (output.path.endsWith('.css')) {
      parts.push(await output.text());
    }
  }
  return parts.join('\n');
}

/**
 * Собирает приложение в формате IIFE и упаковывает всё в единый автономный dist/index.html.
 */
async function buildSingleHtml(): Promise<void> {
  const outdir = path.join(process.cwd(), 'dist');
  await rm(outdir, { recursive: true, force: true });

  const workerCode = await compileWorkerToString();
  const cssCode = await compileCssToString();
  const frontendEntry = path.join(process.cwd(), 'src', 'frontend.tsx');

  const jsBuild = await Bun.build({
    entrypoints: Array.of(frontendEntry),
    minify: true,
    target: 'browser',
    format: 'iife',
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      __INLINE_WORKER_CODE__: JSON.stringify(workerCode),
    },
  });

  if (!jsBuild.success) {
    throw new Error(`Ошибка сборки JS-бандла: ${jsBuild.logs.join('\n')}`);
  }

  const jsArtifact = jsBuild.outputs.at(0);
  if (!jsArtifact) {
    throw new Error('Не удалось получить выходной JS-бандл');
  }

  const rawJsCode = await jsArtifact.text();
  const templateHtml = await Bun.file(path.join(process.cwd(), 'src', 'index.html')).text();

  // Экранируем закрывающие теги внутри бандлов для безопасной вставки в HTML
  const safeCssCode = cssCode.replace(/<\/style>/gi, '<\\/style>');
  const safeJsCode = rawJsCode.replace(/<\/script>/gi, '<\\/script>');

  const iconSvgPath = path.join(process.cwd(), 'src', 'assets', 'icon.svg');
  const manifestPath = path.join(process.cwd(), 'src', 'assets', 'manifest.webmanifest');

  const iconSvgText = await Bun.file(iconSvgPath).text();
  const iconDataUri = `data:image/svg+xml;base64,${Buffer.from(iconSvgText, 'utf8').toString('base64')}`;

  const rawManifestText = await Bun.file(manifestPath).text();
  const inlinedManifestText = rawManifestText.replace('./icon.svg', iconDataUri);
  const manifestDataUri = `data:application/manifest+json;base64,${Buffer.from(inlinedManifestText, 'utf8').toString('base64')}`;

  const cspMetaTag = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self' data:; media-src 'self' blob:; connect-src 'none'; form-action 'self'; base-uri 'none';" />`;

  const standaloneHtml = templateHtml
    .replace('<meta charset="UTF-8" />', () => `<meta charset="UTF-8" />\n    ${cspMetaTag}`)
    .replace(/\.\/assets\/icon\.svg/g, () => iconDataUri)
    .replace('./assets/manifest.webmanifest', () => manifestDataUri)
    .replace('<link rel="stylesheet" href="./index.css" />', () => `<style>${safeCssCode}</style>`)
    .replace(
      '<script type="module" src="./frontend.tsx"></script>',
      () => `<script>${safeJsCode}</script>`,
    );

  const finalPath = path.join(outdir, 'index.html');
  await Bun.write(finalPath, standaloneHtml);

  const sizeKb = (Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1);
  console.log(`✅ Сборка UkeChords завершена: dist/index.html (${sizeKb} KB)`);
}

await buildSingleHtml();
