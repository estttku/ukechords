import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { CircleOfFifthsSvg } from './CircleOfFifthsSvg';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

interface SvgCircleNode {
  cx: number;
  cy: number;
  r: number;
  fill: string;
  stroke: string;
  strokeDasharray: string;
}

/**
 * Извлекает все теги <circle .../> с их геометрией и стилями из SVG.
 */
function extractCircleNodes(markup: string): SvgCircleNode[] {
  const nodes: SvgCircleNode[] = [];
  const regex = /<circle\b([^>]*)\/?>/g;
  let match: RegExpExecArray | null = regex.exec(markup);

  while (match !== null) {
    const attrs = match.at(1) ?? '';
    const cxMatch = attrs.match(/\bcx="([^"]+)"/);
    const cyMatch = attrs.match(/\bcy="([^"]+)"/);
    const rMatch = attrs.match(/\br="([^"]+)"/);
    const fillMatch = attrs.match(/\bfill="([^"]+)"/);
    const strokeMatch = attrs.match(/\bstroke="([^"]+)"/);
    const dashMatch = attrs.match(/\bstroke-dasharray="([^"]+)"/);

    if (cxMatch && cyMatch && rMatch) {
      nodes.push({
        cx: Number.parseFloat(cxMatch.at(1) ?? '0'),
        cy: Number.parseFloat(cyMatch.at(1) ?? '0'),
        r: Number.parseFloat(rMatch.at(1) ?? '0'),
        fill: fillMatch?.at(1) ?? '',
        stroke: strokeMatch?.at(1) ?? '',
        strokeDasharray: dashMatch?.at(1) ?? '',
      });
    }
    match = regex.exec(markup);
  }

  return nodes;
}

describe(`[${INSTRUMENT_HASH_PREFIX}circle] Кварто-квинтовый круг CircleOfFifthsSvg: тоника, параллель и прогрессия`, () => {
  test('Отрисовывает все 12 мажорных и 12 минорных узлов кварто-квинтового круга', () => {
    const markup = renderToStaticMarkup(
      <CircleOfFifthsSvg selectedTonic="C" selectedMode="major" />,
    );

    const expectedMajor = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F');
    const expectedMinor = Array.of(
      'Am',
      'Em',
      'Bm',
      'F#m',
      'C#m',
      'G#m',
      'Ebm',
      'Bbm',
      'Fm',
      'Cm',
      'Gm',
      'Dm',
    );

    for (const maj of expectedMajor) {
      expect(markup).toContain(`>${maj}<`);
    }
    for (const min of expectedMinor) {
      expect(markup).toContain(`>${min}<`);
    }
  });

  test('Выделяет выбранную мажорную тонику (C) зелёным цветом, а параллельный минор (Am) — фиолетовым', () => {
    const markup = renderToStaticMarkup(
      <CircleOfFifthsSvg selectedTonic="C" selectedMode="major" />,
    );

    const circles = extractCircleNodes(markup);
    // Внешний узел C имеет радиус r = 15, внутренний Am — r = 13
    const activeMajor = circles.find((c) => c.r === 15 && c.fill === 'var(--accent-green)');
    const relativeMinor = circles.find((c) => c.r === 13 && c.fill === 'var(--accent-purple)');

    expect(activeMajor).toBeDefined();
    expect(relativeMinor).toBeDefined();

    // Узел C (индекс 0, угол -90°) расположен строго сверху по центру (cx = 128)
    expect(Math.round(activeMajor?.cx ?? 0)).toBe(128);
    expect(Math.round(relativeMinor?.cx ?? 0)).toBe(128);

    // Соседние сектора субдоминанты (F / Dm) и доминанты (G / Em) обведены бирюзовым контуром
    const neighborStrokes = circles.filter((c) => c.stroke === 'var(--accent-cyan)');
    expect(neighborStrokes.length).toBe(4);
  });

  test('В минорном режиме (Am) зелёным выделяется внутренний узел Am, а внешняя параллель C — фиолетовым', () => {
    const markup = renderToStaticMarkup(
      <CircleOfFifthsSvg selectedTonic="A" selectedMode="minor" />,
    );

    const circles = extractCircleNodes(markup);
    const activeMinor = circles.find((c) => c.r === 13 && c.fill === 'var(--accent-green)');
    const relativeMajor = circles.find((c) => c.r === 15 && c.fill === 'var(--accent-purple)');

    expect(activeMinor).toBeDefined();
    expect(relativeMajor).toBeDefined();
    expect(Math.round(activeMinor?.cx ?? 0)).toBe(128);
    expect(Math.round(relativeMajor?.cx ?? 0)).toBe(128);
  });

  test('Подсвечивает аккорды прогрессии (highlightedChords) оранжевыми кольцами и предпросмотр (previewChords) пунктиром', () => {
    // Прогрессия C - Am - F - G7 затрагивает 3 мажорных узла (C, F, G) и 1 минорный (Am)
    const markup = renderToStaticMarkup(
      <CircleOfFifthsSvg
        selectedTonic="C"
        selectedMode="major"
        highlightedChords={Array.of('C', 'Am', 'F', 'G7')}
        previewChords={Array.of('Dm')}
      />,
    );

    const circles = extractCircleNodes(markup);
    const progRings = circles.filter((c) => c.stroke === 'var(--accent-orange)');
    const previewRings = circles.filter(
      (c) => c.stroke === 'var(--accent-cyan)' && c.strokeDasharray === '3 2',
    );

    // 3 мажорных кольца (r = 18.5) + 1 минорное кольцо (r = 16.5) = 4 оранжевых кольца
    expect(progRings.length).toBe(4);
    expect(progRings.filter((c) => c.r === 18.5).length).toBe(3);
    expect(progRings.filter((c) => c.r === 16.5).length).toBe(1);

    // Предпросмотр Dm добавляет 1 пунктирное кольцо вокруг минорного узла (r = 16.5)
    expect(previewRings.length).toBe(1);
    expect(previewRings.at(0)?.r).toBe(16.5);
  });
});
