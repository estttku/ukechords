import { describe, expect, test } from 'bun:test';
import { Note } from '@tonaljs/tonal';
import { applyCapoToChord } from './chord-substitutions';
import {
  convertOverTextToChordPro,
  formatTextToChordProDocument,
  parseChordProContent,
  transposeSingleChord,
} from './chordpro-parser';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}chordpro] Парсер ChordPro, конвертер текста и транспонирование`, () => {
  test('Транспонирование одиночных аккордов вверх/вниз и возврат в исходную тонику через 12 полутонов', () => {
    expect(transposeSingleChord('C', 2)).toBe('D');
    expect(transposeSingleChord('Am7', 3)).toBe('Cm7');
    expect(transposeSingleChord('G7', -2)).toBe('F7');
    expect(transposeSingleChord('F#m7b5', 1)).toBe('Gm7b5');

    const samples = Array.of('C', 'Am', 'Fmaj7', 'G7', 'Dm7b5', 'Bbadd9');
    for (const sym of samples) {
      const up12 = transposeSingleChord(sym, 12);
      const down12 = transposeSingleChord(sym, -12);
      const origRoot = sym.match(/^([A-G][#b]?)/)?.at(1) ?? 'C';
      const upRoot = up12.match(/^([A-G][#b]?)/)?.at(1) ?? 'C';
      const downRoot = down12.match(/^([A-G][#b]?)/)?.at(1) ?? 'C';

      expect(Note.chroma(upRoot)).toBe(Note.chroma(origRoot));
      expect(Note.chroma(downRoot)).toBe(Note.chroma(origRoot));
    }
  });

  test('Разбор метаданных ({title}, {key}), пустых строк и сегментов текста с транспонированием', () => {
    const source = [
      '{title: Midnight Harbor}',
      '{key: Am}',
      '',
      '[Am]Stars above the [G]water [C]glow',
    ].join('\n');

    const lines = parseChordProContent(source, 2);
    expect(lines.length).toBe(4);

    expect(lines.at(0)).toEqual({
      type: 'meta',
      metaKey: 'title',
      metaValue: 'Midnight Harbor',
      segments: [],
    });

    expect(lines.at(1)).toEqual({
      type: 'meta',
      metaKey: 'key',
      metaValue: 'Am',
      segments: [],
    });

    expect(lines.at(2)?.type).toBe('empty');

    // Директивы {tag: ...} после {key: Am} не должны порождать пустых строк в отрендеренном тексте
    const withTags = [
      '{title: Midnight Harbor}',
      '{key: Am}',
      '{tag: Indie}',
      '{tag: Night}',
      '[Am]Stars above',
    ].join('\n');
    const parsedWithTags = parseChordProContent(withTags, 0);
    expect(parsedWithTags.length).toBe(3);
    expect(parsedWithTags.map((l) => l.type)).toEqual(Array.of('meta', 'meta', 'lyric'));

    const lyricLine = lines.at(3);
    expect(lyricLine?.type).toBe('lyric');
    expect(lyricLine?.segments).toEqual(
      Array.of(
        { chord: 'Bm', text: 'Stars above the ' },
        { chord: 'A', text: 'water ' },
        { chord: 'D', text: 'glow' },
      ),
    );
  });

  test('Подряд идущие аккорды без текста разделяются пробельным сегментом без потери аккордов', () => {
    const lines = parseChordProContent('[C][G7][Am]Outro', 0);
    const segs = lines.at(0)?.segments ?? [];

    expect(segs).toEqual(
      Array.of(
        { chord: 'C', text: ' ' },
        { chord: 'G7', text: ' ' },
        { chord: 'Am', text: 'Outro' },
      ),
    );
  });

  test('Конвертация текста «аккорды строкой выше слов» в формат ChordPro', () => {
    const plainSong = ['C          G      Am', 'Let it be, let it be'].join('\n');

    const converted = convertOverTextToChordPro(plainSong);
    expect(converted).toBe('[C]Let it be, [G]let it [Am]be');

    // Повторный вызов на уже размеченном ChordPro-тексте не дублирует скобки
    expect(convertOverTextToChordPro(converted)).toBe(converted);
  });

  test('Формирование полноценного документа .cho с извлечением заголовка из первой строки или имени файла', () => {
    const withTitleLine = ['My Ocean Song', 'C       F', 'Sailing away'].join('\n');

    const doc1 = formatTextToChordProDocument(withTitleLine, 'fallback.txt');
    expect(doc1).toBe('{title: My Ocean Song}\n\n[C]Sailing [F]away');

    // Если первая строка — сами аккорды, заголовок берётся из имени файла
    const chordsFirstLine = ['Am      G', 'Walking home'].join('\n');

    const doc2 = formatTextToChordProDocument(chordsFirstLine, 'Evening_Walk.txt');
    expect(doc2).toBe('{title: Evening_Walk}\n\n[Am]Walking [G]home');
  });

  test('Расчёт аппликатурного аккорда при установке каподастра (applyCapoToChord)', () => {
    expect(applyCapoToChord('D', 0)).toBe('D');
    expect(applyCapoToChord('D', 2)).toBe('C');
    expect(applyCapoToChord('Am', 5)).toBe('Em');
  });
});
