import { describe, expect, test } from 'bun:test';
import { exportWorkspaceJson, parseWorkspaceBackupJson } from './db-backup';
import {
  getStandardTunings,
  parsePresetFromToml,
  serializePresetToToml,
  type UkePresetData,
} from './preset-toml';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}storage] Сериализация TOML-пресетов и JSON-бэкапов`, () => {
  test('Полный цикл TOML (serializePresetToToml -> parsePresetFromToml) сохраняет все коллекции и кастомный строй', () => {
    const customStrings = Array.of('F#4', 'D4', 'F#4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ];

    const preset: UkePresetData = {
      version: 1,
      title: 'Island & Jazz Pack',
      tuningId: 'custom',
      customStrings,
      bpm: 124,
      favoriteChords: Array.of('Cmaj7', 'Am7', 'Dm7', 'G7'),
      favoriteProgressions: Array.of({
        title: 'Autumn Jazz',
        progression: 'Dm7 G7 Cmaj7 Am7',
        tuningId: 'high-g',
        bpm: 110,
      }),
      customStrums: Array.of({
        name: 'Flamenco Accent',
        steps: Array.of('rasgueado', 'rest', 'down', 'up', 'chuck', 'up', 'down', 'up'),
      }),
      customPicks: Array.of({
        name: 'Hybrid Pinch Roll',
        stringSequence: Array.of<0 | 1 | 2 | 3 | Array<0 | 1 | 2 | 3> | 'chuck' | 'up' | 'thump'>(
          Array.of<0 | 1 | 2 | 3>(0, 3),
          1,
          2,
          'chuck',
          'up',
          'thump',
          2,
          3,
        ),
      }),
      customDegreeProgressions: Array.of({
        name: 'My Dorian Vamp',
        numerals: Array.of('im7', 'IV7', 'im7', 'bVII'),
        description: 'Warm Dorian groove',
        mode: 'minor',
      }),
    };

    const tomlString = serializePresetToToml(preset);
    expect(tomlString).toContain('version = 1');
    expect(tomlString).toContain('title = "Island & Jazz Pack"');

    const restored = parsePresetFromToml(tomlString);
    expect(restored).not.toBeNull();
    expect(restored?.title).toBe(preset.title);
    expect(restored?.tuningId).toBe('custom');
    expect(restored?.customStrings).toEqual(customStrings);
    expect(restored?.bpm).toBe(124);
    expect(restored?.favoriteChords).toEqual(preset.favoriteChords);
    expect(restored?.favoriteProgressions).toEqual(preset.favoriteProgressions);
    expect(restored?.customStrums).toEqual(preset.customStrums);
    expect(restored?.customPicks).toEqual(preset.customPicks);
    expect(restored?.customDegreeProgressions).toEqual(preset.customDegreeProgressions);
  });

  test('parsePresetFromToml отклоняет синтаксически битый TOML и невалидные значения полей', () => {
    expect(parsePresetFromToml('invalid = [unclosed')).toBeNull();

    // Неподдерживаемая версия схемы (version != 1)
    const wrongVersion = `
version = 2
title = "Future Preset"
`;
    expect(parsePresetFromToml(wrongVersion)).toBeNull();

    // Темп BPM за пределами допустимого диапазона 40..240
    const outOfRangeBpm = `
version = 1
title = "Too Fast"
bpm = 999
`;
    expect(parsePresetFromToml(outOfRangeBpm)).toBeNull();

    // Некорректное количество струн (3 вместо 4)
    const invalidStrings = `
version = 1
title = "Broken Strings"
tuningId = "custom"
customStrings = ["G4", "C4", "E4"]
`;
    expect(parsePresetFromToml(invalidStrings)).toBeNull();
  });

  test('Стандартные строи укулеле содержат ровно по 4 ноты с октавами', () => {
    const tunings = getStandardTunings();
    const keys = Array.of(
      'high-g' as const,
      'low-g' as const,
      'baritone' as const,
      'd-tuning' as const,
    );

    for (const key of keys) {
      const notes = tunings[key];
      expect(notes.length).toBe(4);
      for (const note of notes) {
        expect(/^[A-G][#b]?\d$/.test(note)).toBe(true);
      }
    }
  });

  test('Полный цикл JSON-бэкапа (exportWorkspaceJson -> parseWorkspaceBackupJson) восстанавливает состояние', () => {
    const snapshot: Record<string, unknown> = {
      theme: 'dark',
      locale: 'ru',
      tuningId: 'high-g',
      bpm: 115,
      favorites: Array.of({
        id: 'C_high-g_0-0-0-3',
        symbol: 'C',
        tuningId: 'high-g',
        frets: Array.of(0, 0, 0, 3),
        createdAt: 1700000000000,
      }),
      localSheets: Array.of({
        id: 'sheet-1',
        title: 'Test Song',
        content: '{title: Test Song}\n[C]Hello [G]world',
        updatedAt: 1700000000000,
        lastOpenedAt: 1700000000000,
        isStarred: true,
      }),
    };

    const jsonText = exportWorkspaceJson(snapshot);
    const restored = parseWorkspaceBackupJson(jsonText);

    expect(restored).not.toBeNull();
    expect(restored?.theme).toBe('dark');
    expect(restored?.bpm).toBe(115);
    expect(restored?.favorites).toEqual(snapshot.favorites);
    expect(restored?.localSheets).toEqual(snapshot.localSheets);
  });

  test('parseWorkspaceBackupJson отклоняет битый JSON и файлы от других приложений', () => {
    expect(parseWorkspaceBackupJson('{not valid json')).toBeNull();
    expect(parseWorkspaceBackupJson('null')).toBeNull();

    const alienBackup = JSON.stringify({
      app: 'OtherApp',
      exportedAt: Date.now(),
      data: { theme: 'dark' },
    });
    expect(parseWorkspaceBackupJson(alienBackup)).toBeNull();
  });
});
