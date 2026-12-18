import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { getStandardTunings } from '../utils/preset-toml';
import { type HighlightedFretNote, LongFretboardSvg } from './LongFretboardSvg';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];

/**
 * Извлекает вертикальные линии порожков <line x1="..." x2="..." stroke-width="..."/> из SVG.
 */
function extractVerticalFretLines(markup: string): Array<{ x: number; strokeWidth: number }> {
  const lines: Array<{ x: number; strokeWidth: number }> = [];
  const regex = /<line\b([^>]*)\/?>/g;
  let match: RegExpExecArray | null = regex.exec(markup);

  while (match !== null) {
    const attrs = match.at(1) ?? '';
    const x1Match = attrs.match(/\bx1="([^"]+)"/);
    const x2Match = attrs.match(/\bx2="([^"]+)"/);
    const swMatch = attrs.match(/\bstroke-width="([^"]+)"/);
    if (x1Match && x2Match && swMatch) {
      const x1 = Number.parseFloat(x1Match.at(1) ?? '0');
      const x2 = Number.parseFloat(x2Match.at(1) ?? '0');
      if (Math.abs(x1 - x2) < 0.01) {
        lines.push({
          x: x1,
          strokeWidth: Number.parseFloat(swMatch.at(1) ?? '1'),
        });
      }
    }
    match = regex.exec(markup);
  }

  return lines;
}

/**
 * Извлекает текстовые подписи номеров ладов (y = 14) с их X-координатами.
 */
function extractFretNumberLabels(markup: string): Array<{ x: number; fret: number }> {
  const items: Array<{ x: number; fret: number }> = [];
  const regex = /<text\b([^>]*)>(\d+)<\/text>/g;
  let match: RegExpExecArray | null = regex.exec(markup);

  while (match !== null) {
    const attrs = match.at(1) ?? '';
    const num = Number.parseInt(match.at(2) ?? '0', 10);
    const xMatch = attrs.match(/\bx="([^"]+)"/);
    const yMatch = attrs.match(/\by="14"/);
    if (xMatch && yMatch) {
      items.push({
        x: Number.parseFloat(xMatch.at(1) ?? '0'),
        fret: num,
      });
    }
    match = regex.exec(markup);
  }

  return items;
}

/**
 * Извлекает кружки <circle .../> с координатами и цветом заливки.
 */
function extractBoardCircles(
  markup: string,
): Array<{ cx: number; cy: number; r: number; fill: string }> {
  const circles: Array<{ cx: number; cy: number; r: number; fill: string }> = [];
  const regex = /<circle\b([^>]*)\/?>/g;
  let match: RegExpExecArray | null = regex.exec(markup);

  while (match !== null) {
    const attrs = match.at(1) ?? '';
    const cxMatch = attrs.match(/\bcx="([^"]+)"/);
    const cyMatch = attrs.match(/\bcy="([^"]+)"/);
    const rMatch = attrs.match(/\br="([^"]+)"/);
    const fillMatch = attrs.match(/\bfill="([^"]+)"/);
    if (cxMatch && cyMatch && rMatch) {
      circles.push({
        cx: Number.parseFloat(cxMatch.at(1) ?? '0'),
        cy: Number.parseFloat(cyMatch.at(1) ?? '0'),
        r: Number.parseFloat(rMatch.at(1) ?? '0'),
        fill: fillMatch?.at(1) ?? '',
      });
    }
    match = regex.exec(markup);
  }

  return circles;
}

describe(`[${INSTRUMENT_HASH_PREFIX}fretboard] Горизонтальный гриф LongFretboardSvg: гаммы, определитель и левша`, () => {
  test('Верхний порожек и нумерация ладов зеркалируются при переключении leftHanded', () => {
    const rightMarkup = renderToStaticMarkup(
      <LongFretboardSvg tuningStrings={HIGH_G} fretCount={12} leftHanded={false} />,
    );
    const leftMarkup = renderToStaticMarkup(
      <LongFretboardSvg tuningStrings={HIGH_G} fretCount={12} leftHanded />,
    );

    const rightNut = extractVerticalFretLines(rightMarkup).find((l) => l.strokeWidth === 4);
    const leftNut = extractVerticalFretLines(leftMarkup).find((l) => l.strokeWidth === 4);

    // nutWidth = 42, fretWidth = 54, fretCount = 12, padding = 16 -> totalWidth = 706
    expect(rightNut?.x).toBe(42);
    expect(leftNut?.x).toBe(706 - 42);

    const rightFrets = extractFretNumberLabels(rightMarkup).sort((a, b) => a.x - b.x);
    const leftFrets = extractFretNumberLabels(leftMarkup).sort((a, b) => a.x - b.x);

    expect(rightFrets.map((f) => f.fret)).toEqual(Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12));
    expect(leftFrets.map((f) => f.fret)).toEqual(Array.of(12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1));
  });

  test('Подсветка нот гаммы (highlightedNotes) отображает тонику, ступени и активную ноту в правильных координатах', () => {
    const scaleNotes: HighlightedFretNote[] = Array.of(
      { stringIndex: 1, fret: 0, label: 'C', isRoot: true },
      { stringIndex: 2, fret: 0, label: 'E', isRoot: false },
      { stringIndex: 3, fret: 3, label: 'C', isRoot: true, isPlaying: true },
    );

    const rightMarkup = renderToStaticMarkup(
      <LongFretboardSvg
        tuningStrings={HIGH_G}
        fretCount={12}
        leftHanded={false}
        highlightedNotes={scaleNotes}
      />,
    );
    const leftMarkup = renderToStaticMarkup(
      <LongFretboardSvg
        tuningStrings={HIGH_G}
        fretCount={12}
        leftHanded
        highlightedNotes={scaleNotes}
      />,
    );

    const rightCircles = extractBoardCircles(rightMarkup);
    const leftCircles = extractBoardCircles(leftMarkup);

    // Активная проигрываемая нота (isPlaying = true) имеет радиус 13 и заливку var(--accent-green)
    const rightPlaying = rightCircles.find((c) => c.fill === 'var(--accent-green)' && c.r === 13);
    const leftPlaying = leftCircles.find((c) => c.fill === 'var(--accent-green)' && c.r === 13);

    expect(rightPlaying).toBeDefined();
    expect(leftPlaying).toBeDefined();

    // 3-й лад: в режиме правши X = 42 + 2.5 * 54 = 177, в режиме левши X = (706 - 42) - 2.5 * 54 = 529
    expect(rightPlaying?.cx).toBe(177);
    expect(leftPlaying?.cx).toBe(529);
    // 1-я струна (stringIndex: 3) всегда находится на верхней линии грифа (rowIdx = 0 -> y = 24)
    expect(rightPlaying?.cy).toBe(24);
    expect(leftPlaying?.cy).toBe(24);
  });

  test('Интерактивный выбор ладов для обратного определителя (selectedFrets) отображает точные имена нот даже в кастомном строе', () => {
    const customStrings = Array.of('F#4', 'D4', 'F#4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];
    const selected = Array.of(0, 2, 1, 2) as unknown as readonly [number, number, number, number];

    const markup = renderToStaticMarkup(
      <LongFretboardSvg
        tuningStrings={customStrings}
        fretCount={12}
        leftHanded={false}
        selectedFrets={selected}
        onToggleFret={() => {}}
      />,
    );

    // Проверяем, что для зажатых позиций отрисовались 4 зелёных маркера с именами нот:
    // F#4 + 0 = F#, D4 + 2 = E, F#4 + 1 = G, A4 + 2 = B
    const selectedDots = extractBoardCircles(markup).filter(
      (c) => c.fill === 'var(--accent-green)' && c.r === 10.5,
    );
    expect(selectedDots.length).toBe(4);
    expect(markup).toContain('>F#<');
    expect(markup).toContain('>E<');
    expect(markup).toContain('>G<');
    expect(markup).toContain('>B<');
  });
});
