import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { ChangelogContent } from './index';

export interface MacroChangelogRelease extends ChangelogContent {
  version: string;
}

function compareSemverDesc(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Макрос времени сборки: читает *.ts файлы из папки changelog и возвращает JSON-строку.
 */
export function loadChangelogReleasesJsonMacro(): string {
  const dir = import.meta.dir;
  const files = readdirSync(dir);
  const transpiler = new Bun.Transpiler({ loader: 'ts' });
  const releases: MacroChangelogRelease[] = [];

  for (const fileName of files) {
    if (!fileName.endsWith('.ts')) continue;
    if (fileName === 'index.ts' || fileName.endsWith('.macro.ts')) continue;

    const version = fileName.replace(/\.ts$/, '');
    const sourceTs = readFileSync(path.join(dir, fileName), 'utf8');
    const jsCode = transpiler.transformSync(sourceTs).replace(/export\s+default\s+/, 'return ');

    const evaluator = new Function(jsCode) as () => Partial<ChangelogContent> | undefined;
    const candidate = evaluator();

    if (candidate && Array.isArray(candidate.ru) && Array.isArray(candidate.en)) {
      releases.push({
        version,
        ru: Array.from(candidate.ru),
        en: Array.from(candidate.en),
      });
    }
  }

  releases.sort((a, b) => compareSemverDesc(a.version, b.version));
  return JSON.stringify(releases);
}
