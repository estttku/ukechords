import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  clampDropdownIndex,
  computeCenteredDropdownScrollTop,
  type DropdownOptionItem,
  filterDropdownOptions,
  SearchableDropdown,
} from './SearchableDropdown';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

const CHORD_TYPE_OPTIONS: readonly DropdownOptionItem[] = Array.of(
  { value: 'maj', label: 'Major' },
  { value: 'm', label: 'm' },
  { value: '7', label: '7' },
  { value: 'maj7', label: 'maj7' },
  { value: 'M7', label: 'M7' },
  { value: 'm7', label: 'm7' },
  { value: 'm6', label: 'm6' },
  { value: 'dim', label: 'dim' },
);

const CADENCE_OPTIONS: readonly DropdownOptionItem[] = Array.of(
  { value: 'pop', label: 'Pop Axis (I - V - vi - IV)', secondaryLabel: '→ C G Am F' },
  { value: 'jazz', label: 'Jazz Turnaround (ii7 - V7 - Imaj7)', secondaryLabel: '→ Dm7 G7 Cmaj7' },
  {
    value: 'andalusian',
    label: 'Andalusian Cadence (vi - V - IV - III)',
    secondaryLabel: '→ Am G F E',
  },
);

describe(`[${INSTRUMENT_HASH_PREFIX}dropdown] Поиск и навигация выпадающего списка SearchableDropdown`, () => {
  test('В режиме strict-single-letter одиночная буква "m" находит только минорные аккорды и исключает "Major" и "M7"', () => {
    const minorMatches = filterDropdownOptions(CHORD_TYPE_OPTIONS, 'm', 'strict-single-letter');
    const values = minorMatches.map((o) => o.value);

    expect(values).toEqual(Array.of('m', 'm7', 'm6'));
    expect(values).not.toContain('maj');
    expect(values).not.toContain('maj7');
    expect(values).not.toContain('M7');
    expect(values).not.toContain('dim');
  });

  test('В режиме strict-single-letter заглавная буква "M" находит только "Major" и "M7", не цепляя минорные', () => {
    const majorMatches = filterDropdownOptions(CHORD_TYPE_OPTIONS, 'M', 'strict-single-letter');
    const values = majorMatches.map((o) => o.value);

    expect(values).toEqual(Array.of('maj', 'M7'));
    expect(values).not.toContain('m');
    expect(values).not.toContain('m7');
  });

  test('В режиме insensitive (для прогрессий) поиск полностью независим от регистра', () => {
    const lowerQuery = filterDropdownOptions(CADENCE_OPTIONS, 'jazz', 'insensitive');
    const upperQuery = filterDropdownOptions(CADENCE_OPTIONS, 'JAZZ', 'insensitive');
    const chordQuery = filterDropdownOptions(CADENCE_OPTIONS, 'cmaj7', 'insensitive');

    expect(lowerQuery.map((o) => o.value)).toEqual(Array.of('jazz'));
    expect(upperQuery.map((o) => o.value)).toEqual(Array.of('jazz'));
    expect(chordQuery.map((o) => o.value)).toEqual(Array.of('jazz'));
  });

  test('clampDropdownIndex останавливается на верхней (0) и нижней (length - 1) границах без циклического переноса', () => {
    expect(clampDropdownIndex(0, -1, 5)).toBe(0);
    expect(clampDropdownIndex(0, -10, 5)).toBe(0);
    expect(clampDropdownIndex(4, 1, 5)).toBe(4);
    expect(clampDropdownIndex(4, 10, 5)).toBe(4);
    expect(clampDropdownIndex(2, 1, 5)).toBe(3);
    expect(clampDropdownIndex(2, -1, 5)).toBe(1);
    expect(clampDropdownIndex(0, 1, 0)).toBe(0);
  });

  test('computeCenteredDropdownScrollTop центрирует выбранный после перезагрузки элемент в списке и зажимает края', () => {
    expect(
      computeCenteredDropdownScrollTop({
        itemOffsetTop: 600,
        itemHeight: 30,
        containerHeight: 240,
        scrollHeight: 1200,
      }),
    ).toBe(495);

    expect(
      computeCenteredDropdownScrollTop({
        itemOffsetTop: 0,
        itemHeight: 30,
        containerHeight: 240,
        scrollHeight: 1200,
      }),
    ).toBe(0);

    expect(
      computeCenteredDropdownScrollTop({
        itemOffsetTop: 1170,
        itemHeight: 30,
        containerHeight: 240,
        scrollHeight: 1200,
      }),
    ).toBe(960);
  });

  test('SearchableDropdown с autoWidth сохраняет компактный триггер (truncate) при широком выпадающем списке', () => {
    const html = renderToStaticMarkup(
      createElement(SearchableDropdown, {
        autoWidth: true,
        triggerClassName: 'w-[240px]',
        options: Array.of({
          value: 'combo-1',
          label: 'Combo: Spanish Rasgueado & Pinch',
          tooltip: 'Combo: Spanish Rasgueado & Pinch\nОписание на новой строке',
        }),
        value: 'combo-1',
        onChange: () => {},
      }),
    );

    expect(html).toContain('w-[240px]');
    expect(html).toContain('truncate');
    expect(html).not.toContain('w-auto max-w-full');
  });

  test('При повторной инициализации с сохранённым после перезагрузки значением в середине списка (например, m9 на Аккордах) индекс вычисляется точно', () => {
    const chordOptions: DropdownOptionItem[] = Array.from({ length: 40 }, (_, idx) => ({
      value: idx === 22 ? 'm9' : `type-${idx}`,
      label: idx === 22 ? 'm9' : `Type ${idx}`,
    }));

    const selectedIdx = chordOptions.findIndex((o) => o.value === 'm9');
    expect(selectedIdx).toBe(22);

    // Высота одного пункта 28px, видимая высота окна списка 224px (8 пунктов), общая высота 40 * 28 = 1120px
    // Ожидаемая позиция прокрутки для центрирования 22-го пункта: 22 * 28 - 224 / 2 + 28 / 2 = 616 - 112 + 14 = 518
    const scrollTop = computeCenteredDropdownScrollTop({
      itemOffsetTop: selectedIdx * 28,
      itemHeight: 28,
      containerHeight: 224,
      scrollHeight: chordOptions.length * 28,
    });
    expect(scrollTop).toBe(518);
  });
});
