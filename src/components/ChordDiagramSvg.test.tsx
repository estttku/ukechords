import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildVoicingFromFrets } from '../theory/chord-table-presets';
import type { ChordVoicing } from '../types/music';
import { getStandardTunings } from '../utils/preset-toml';
import { ChordDiagramSvg } from './ChordDiagramSvg';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];

/**
 * Извлекает все теги <text ...>...</text> с их X-координатами из сгенерированного SVG.
 */
function extractSvgTextNodes(markup: string): Array<{ x: number; y: number; text: string }> {
  const results: Array<{ x: number; y: number; text: string }> = [];
  const regex = /<text\b([^>]*)>([^<]*)<\/text>/g;
  let match: RegExpExecArray | null = regex.exec(markup);

  while (match !== null) {
    const attrs = match.at(1) ?? '';
    const text = (match.at(2) ?? '').trim();
    const xMatch = attrs.match(/\bx="([^"]+)"/);
    const yMatch = attrs.match(/\by="([^"]+)"/);
    if (xMatch && yMatch && text.length > 0) {
      results.push({
        x: Number.parseFloat(xMatch.at(1) ?? '0'),
        y: Number.parseFloat(yMatch.at(1) ?? '0'),
        text,
      });
    }
    match = regex.exec(markup);
  }

  return results;
}

/**
 * Извлекает все кружки <circle .../> с координатами центра, радиусом и заливкой.
 */
function extractSvgCircles(
  markup: string,
): Array<{ cx: number; cy: number; r: number; fill: string }> {
  const results: Array<{ cx: number; cy: number; r: number; fill: string }> = [];
  const regex = /<circle\b([^>]*)\/?>/g;
  let match: RegExpExecArray | null = regex.exec(markup);

  while (match !== null) {
    const attrs = match.at(1) ?? '';
    const cxMatch = attrs.match(/\bcx="([^"]+)"/);
    const cyMatch = attrs.match(/\bcy="([^"]+)"/);
    const rMatch = attrs.match(/\br="([^"]+)"/);
    const fillMatch = attrs.match(/\bfill="([^"]+)"/);
    if (cxMatch && cyMatch && rMatch) {
      results.push({
        cx: Number.parseFloat(cxMatch.at(1) ?? '0'),
        cy: Number.parseFloat(cyMatch.at(1) ?? '0'),
        r: Number.parseFloat(rMatch.at(1) ?? '0'),
        fill: fillMatch?.at(1) ?? '',
      });
    }
    match = regex.exec(markup);
  }

  return results;
}

describe(`[${INSTRUMENT_HASH_PREFIX}svg] Рендеринг SVG-диаграмм и зеркалирование для левши (leftHanded)`, () => {
  test('Подписи 4 струн (G C E A) зеркалируются в (A E C G) при включении leftHanded', () => {
    const cVoicing = buildVoicingFromFrets(
      Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number],
    );

    const rightMarkup = renderToStaticMarkup(
      <ChordDiagramSvg
        symbol="C"
        voicing={cVoicing}
        tuningStrings={HIGH_G}
        leftHanded={false}
        showLike={false}
      />,
    );
    const leftMarkup = renderToStaticMarkup(
      <ChordDiagramSvg
        symbol="C"
        voicing={cVoicing}
        tuningStrings={HIGH_G}
        leftHanded
        showLike={false}
      />,
    );

    // Подписи струн расположены внизу диаграммы (y > 140)
    const rightLabels = extractSvgTextNodes(rightMarkup)
      .filter((n) => n.y > 140)
      .sort((a, b) => a.x - b.x)
      .map((n) => n.text);

    const leftLabels = extractSvgTextNodes(leftMarkup)
      .filter((n) => n.y > 140)
      .sort((a, b) => a.x - b.x)
      .map((n) => n.text);

    expect(rightLabels).toEqual(Array.of('G', 'C', 'E', 'A'));
    expect(leftLabels).toEqual(Array.of('A', 'E', 'C', 'G'));
  });

  test('Точка прижатия 1-й струны (аккорд C: 0-0-0-3) переносится с правого края на левый в режиме левши', () => {
    const cVoicing = buildVoicingFromFrets(
      Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number],
    );

    const rightMarkup = renderToStaticMarkup(
      <ChordDiagramSvg
        symbol="C"
        voicing={cVoicing}
        tuningStrings={HIGH_G}
        leftHanded={false}
        showLike={false}
      />,
    );
    const leftMarkup = renderToStaticMarkup(
      <ChordDiagramSvg
        symbol="C"
        voicing={cVoicing}
        tuningStrings={HIGH_G}
        leftHanded
        showLike={false}
      />,
    );

    // Для C (0-0-0-3) зажатая нота на 3-м ладу 1-й струны является основным тоном (accent-orange)
    const rightRootDot = extractSvgCircles(rightMarkup).find(
      (c) => c.fill === 'var(--accent-orange)' && c.r >= 8,
    );
    const leftRootDot = extractSvgCircles(leftMarkup).find(
      (c) => c.fill === 'var(--accent-orange)' && c.r >= 8,
    );

    expect(rightRootDot).toBeDefined();
    expect(leftRootDot).toBeDefined();

    // В обычном режиме 1-я струна находится на правой границе сетки (x = 30 + 90 = 120),
    // в режиме левши — на левой границе сетки (x = 30)
    expect(rightRootDot?.cx).toBe(120);
    expect(leftRootDot?.cx).toBe(30);
    expect(rightRootDot?.cy).toBe(leftRootDot?.cy);
  });

  test('Открытые струны (0) и глушение (×) корректно отражаются по горизонтали при leftHanded', () => {
    // Аппликатура с глушением 4-й струны (-1) и открытой 1-й струной (0): [-1, 2, 3, 0]
    const voicing: ChordVoicing = {
      frets: Array.of(-1, 2, 3, 0) as unknown as readonly [number, number, number, number],
      fingers: Array.of(0, 1, 2, 0) as unknown as readonly [number, number, number, number],
      baseFret: 1,
      barreFret: null,
      barreFromString: null,
      barreToString: null,
      score: 80,
    };

    const rightMarkup = renderToStaticMarkup(
      <ChordDiagramSvg
        symbol="C"
        voicing={voicing}
        tuningStrings={HIGH_G}
        leftHanded={false}
        showLike={false}
      />,
    );
    const leftMarkup = renderToStaticMarkup(
      <ChordDiagramSvg
        symbol="C"
        voicing={voicing}
        tuningStrings={HIGH_G}
        leftHanded
        showLike={false}
      />,
    );

    // Открытая 1-я струна (кружок над порожком r = 2.6)
    const rightOpen = extractSvgCircles(rightMarkup).find((c) => Math.abs(c.r - 2.6) < 0.01);
    const leftOpen = extractSvgCircles(leftMarkup).find((c) => Math.abs(c.r - 2.6) < 0.01);

    expect(rightOpen?.cx).toBe(120);
    expect(leftOpen?.cx).toBe(30);

    // Крестик глушения 4-й струны содержит диагональную линию x1="27.4" для правши и x1="117.4" для левши
    expect(rightMarkup).toContain('x1="27.4"');
    expect(leftMarkup).toContain('x1="117.4"');
  });

  test('Высокая позиция с баррэ (Gm на 5-м ладу: 7-7-6-5) отрисовывает баррэ и номер стартового лада', () => {
    const highPosVoicing: ChordVoicing = {
      frets: Array.of(7, 7, 6, 5) as unknown as readonly [number, number, number, number],
      fingers: Array.of(3, 4, 2, 1) as unknown as readonly [number, number, number, number],
      baseFret: 5,
      barreFret: 5,
      barreFromString: 0,
      barreToString: 3,
      score: 70,
    };

    const markup = renderToStaticMarkup(
      <ChordDiagramSvg
        symbol="Gm"
        voicing={highPosVoicing}
        tuningStrings={HIGH_G}
        leftHanded
        showLike={false}
      />,
    );

    const texts = extractSvgTextNodes(markup);
    expect(texts.some((t) => t.text === '5' && t.x < 30)).toBe(true);
    expect(markup).toContain('fill="var(--accent-purple)"');
  });
});
