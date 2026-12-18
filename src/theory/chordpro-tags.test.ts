import { describe, expect, test } from 'bun:test';
import {
  collectAllTagsFromSheets,
  extractChordProMetadata,
  extractFolderTagsFromZipPath,
  normalizeChordProTagsSyntax,
  removeTagFromChordPro,
  updateChordProMetadata,
} from './chordpro-tags';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}chordpro-tags] Управление тегами и метаданными ChordPro`, () => {
  test('Извлекает {title}, {key} и множественные {tag} без дубликатов по регистру', () => {
    const doc = [
      '{title: Island Breeze}',
      '{key: Am}',
      '{tag: Rock}',
      '{tag: rock}',
      '{tags: Acoustic, Summer}',
      '[Am]Hello [G]world',
    ].join('\n');

    const meta = extractChordProMetadata(doc);
    expect(meta.title).toBe('Island Breeze');
    expect(meta.key).toBe('Am');
    expect(meta.tags).toEqual(Array.of('Rock', 'Acoustic', 'Summer'));
  });

  test('Консолидирует теги в единую директиву {tags: ...} после {key: ...}, после {title: ...} или в начале файла', () => {
    // 1. Есть и {title}, и {key}
    const withTitleAndKey = updateChordProMetadata('{title: Song}\n{key: Dm}\n[Dm]Line', {
      title: 'Song',
      key: 'Dm',
      tags: Array.of('Folk', 'Ballad'),
    });
    expect(withTitleAndKey).toBe('{title: Song}\n{key: Dm}\n{tags: Folk, Ballad}\n[Dm]Line');

    // 2. Есть только {title} без {key}
    const onlyTitle = updateChordProMetadata('{title: Solo Song}\n[C]Line', {
      title: 'Solo Song',
      key: '',
      tags: Array.of('Pop'),
    });
    expect(onlyTitle).toBe('{title: Solo Song}\n{tags: Pop}\n[C]Line');

    // 3. Нет ни {title}, ни {key} — теги добавляются в самом начале
    const noHeaders = updateChordProMetadata('[G]Just chords [C]here', {
      title: '',
      key: '',
      tags: Array.of('Instrumental'),
    });
    expect(noHeaders).toBe('{tags: Instrumental}\n[G]Just chords [C]here');

    // 4. Автоматическая конвертация отдельных {tag: 1} и {tag: 2} в {tags: 1, 2}
    const legacyMultiTag = '{title: Legacy}\n{key: Am}\n{tag: 1}\n{tag: 2}\n[Am]Lyrics';
    const normalized = normalizeChordProTagsSyntax(legacyMultiTag);
    expect(normalized).toBe('{title: Legacy}\n{key: Am}\n{tags: 1, 2}\n[Am]Lyrics');

    // Песня без тегов остаётся без изменений
    const noTagsSong = '{title: Clean}\n[C]Hello';
    expect(normalizeChordProTagsSyntax(noTagsSong)).toBe(noTagsSong);
  });

  test('removeTagFromChordPro удаляет указанный тег без учёта регистра и не повреждает остальные директивы', () => {
    const initial = '{title: Track}\n{key: C}\n{tag: Jazz}\n{tag: Swing}\n[C]Body';
    const afterRemove = removeTagFromChordPro(initial, 'jazz');

    expect(afterRemove).toBe('{title: Track}\n{key: C}\n{tags: Swing}\n[C]Body');
    // Повторное удаление несуществующего тега возвращает исходную строку без изменений
    expect(removeTagFromChordPro(afterRemove, 'blues')).toBe(afterRemove);
  });

  test('extractFolderTagsFromZipPath извлекает вложенные папки (Стиль / Исполнитель) и игнорирует __MACOSX', () => {
    expect(extractFolderTagsFromZipPath('Rock/The Beatles/Let It Be.cho')).toEqual(
      Array.of('Rock', 'The Beatles'),
    );
    expect(extractFolderTagsFromZipPath('root_song.txt')).toEqual([]);
    expect(extractFolderTagsFromZipPath('__MACOSX/._song.cho')).toEqual([]);
    expect(extractFolderTagsFromZipPath('Folk\\Bob Dylan\\Blowin.cho')).toEqual(
      Array.of('Folk', 'Bob Dylan'),
    );
  });

  test('collectAllTagsFromSheets агрегирует уникальные теги и подсчитывает количество песен', () => {
    const sheets = Array.of(
      { content: '{title: A}\n{tag: Rock}\n{tag: 90s}\n[C]Text' },
      { content: '{title: B}\n{tag: rock}\n{tag: Acoustic}\n[G]Text' },
      { content: '{title: C}\n[Am]No tags' },
    );

    const summary = collectAllTagsFromSheets(sheets);
    expect(summary).toEqual(
      Array.of({ tag: '90s', count: 1 }, { tag: 'Acoustic', count: 1 }, { tag: 'Rock', count: 2 }),
    );
  });
});
