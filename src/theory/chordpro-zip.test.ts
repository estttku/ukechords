import { describe, expect, test } from 'bun:test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { extractChordProMetadata } from './chordpro-tags';
import {
  buildSongsZipArchive,
  parseSongsFromZipArchive,
  sanitizeZipSongFileName,
} from './chordpro-zip';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}chordpro-zip] Импорт и экспорт песенников в ZIP`, () => {
  test('Экспорт ZIP раскладывает песни в папки по порядку тегов и воссоздаёт исходную структуру после импорта', () => {
    const initialSheets = Array.of(
      {
        title: 'Midnight Coding on the Shore (Original Demo)',
        content:
          '{title: Midnight Coding on the Shore (Original Demo)}\n{tag: Indie}\n{tag: Night Sessions}\n[Am]Stars',
      },
      {
        title: 'Звезда по имени Солнце',
        content: '{title: Звезда по имени Солнце}\n{tag: Русский рок}\n{tag: Кино}\n[Am]Белый снег',
      },
      {
        title: 'Root Track',
        content: '{title: Root Track}\n[C]Without folders',
      },
    );

    // 1. Экспортируем в ZIP
    const zipBytes = buildSongsZipArchive(initialSheets);
    const unpacked = unzipSync(zipBytes);
    const exportedPaths = Object.keys(unpacked);

    expect(exportedPaths).toEqual(
      Array.of(
        'Indie/Night Sessions/Midnight Coding on the Shore (Original Demo).cho',
        'Русский рок/Кино/Звезда по имени Солнце.cho',
        'Root Track.cho',
      ),
    );

    // Проверка плоского экспорта (mapTagsToFolders: false) — все файлы лежат в корне архива без папок
    const flatZipBytes = buildSongsZipArchive(initialSheets, { mapTagsToFolders: false });
    const flatPaths = Object.keys(unzipSync(flatZipBytes));
    expect(flatPaths).toEqual(
      Array.of(
        'Midnight Coding on the Shore (Original Demo).cho',
        'Звезда по имени Солнце.cho',
        'Root Track.cho',
      ),
    );

    // 2. Повторно импортируем экспортированный архив — структура тегов должна совпасть 1-в-1
    const reimported = parseSongsFromZipArchive(zipBytes, {
      convertFoldersToTags: true,
      archiveFileName: 'ukechords-songs.zip',
    });
    expect(reimported.length).toBe(3);

    const indieSong = reimported.find(
      (s) => s.title === 'Midnight Coding on the Shore (Original Demo)',
    );
    expect(extractChordProMetadata(indieSong?.content ?? '').tags).toEqual(
      Array.of('Indie', 'Night Sessions'),
    );

    const kinoSong = reimported.find((s) => s.title === 'Звезда по имени Солнце');
    expect(extractChordProMetadata(kinoSong?.content ?? '').tags).toEqual(
      Array.of('Русский рок', 'Кино'),
    );

    const rootSong = reimported.find((s) => s.title === 'Root Track');
    expect(extractChordProMetadata(rootSong?.content ?? '').tags).toEqual([]);
  });

  test('sanitizeZipSongFileName удаляет только запрещённые в ФС символы', () => {
    expect(sanitizeZipSongFileName('Song: Part 1 / Part 2?')).toBe('Song Part 1 Part 2');
    expect(sanitizeZipSongFileName('   ')).toBe('Untitled Song');
  });

  test('Импорт ZIP отбрасывает имя корневой папки архива (например, ukechords-songs) и сохраняет вложенные теги', () => {
    const archive = zipSync({
      'ukechords-songs/Rock/The Beatles/Let It Be.cho': strToU8(
        '{title: Let It Be}\n{key: C}\n[C]When I [G]find',
      ),
      'ukechords-songs/Folk/Bob Dylan/Blowin.txt': strToU8('[G]How many [C]roads'),
      'ukechords-songs/Solo_Root_Song.cho': strToU8('{title: Root Track}\n[Am]Alone'),
      '__MACOSX/ukechords-songs/Rock/._Let It Be.cho': strToU8('appledouble'),
      'ukechords-songs/Rock/cover.jpg': new Uint8Array(Array.of(0xff, 0xd8, 0xff)),
    });

    const withFolderTags = parseSongsFromZipArchive(archive, {
      convertFoldersToTags: true,
      archiveFileName: 'ukechords-songs.zip',
    });
    expect(withFolderTags.length).toBe(3);

    const beatlesSong = withFolderTags.find((s) => s.title === 'Let It Be');
    expect(beatlesSong).toBeDefined();
    const beatlesMeta = extractChordProMetadata(beatlesSong?.content ?? '');
    expect(beatlesMeta.tags).toEqual(Array.of('Rock', 'The Beatles'));
    expect(beatlesMeta.tags).not.toContain('ukechords-songs');
    expect(beatlesSong?.content).toContain(
      '{title: Let It Be}\n{key: C}\n{tags: Rock, The Beatles}',
    );

    const dylanSong = withFolderTags.find((s) => s.title === 'Blowin');
    expect(dylanSong).toBeDefined();
    expect(extractChordProMetadata(dylanSong?.content ?? '').tags).toEqual(
      Array.of('Folk', 'Bob Dylan'),
    );

    const rootSong = withFolderTags.find((s) => s.title === 'Root Track');
    expect(rootSong).toBeDefined();
    expect(extractChordProMetadata(rootSong?.content ?? '').tags).toEqual([]);
  });

  test('Теги папок при импорте ZIP ставятся выше пользовательских тегов и не дублируются при повторном экспорте/импорте', () => {
    // В песне уже был пользовательский тег "Favorite" и один совпадающий по регистру тег "rock"
    const sourceArchive = zipSync({
      'Rock/Queen/Bohemian Rhapsody.cho': strToU8(
        '{title: Bohemian Rhapsody}\n{key: Bb}\n{tag: Favorite}\n{tag: rock}\n[Bb]Is this the real life',
      ),
    });

    const firstImport = parseSongsFromZipArchive(sourceArchive, { convertFoldersToTags: true });
    const song1 = firstImport.at(0);
    expect(song1).toBeDefined();

    // Теги папок ("Rock", "Queen") должны стоять выше пользовательского ("Favorite"), без дубля "rock"
    expect(extractChordProMetadata(song1?.content ?? '').tags).toEqual(
      Array.of('Rock', 'Queen', 'Favorite'),
    );

    // Повторный экспорт и повторный импорт не должны плодить теги
    const exportedZip = buildSongsZipArchive(firstImport);
    const secondImport = parseSongsFromZipArchive(exportedZip, {
      convertFoldersToTags: true,
      archiveFileName: 'ukechords-songs.zip',
    });
    expect(extractChordProMetadata(secondImport.at(0)?.content ?? '').tags).toEqual(
      Array.of('Rock', 'Queen', 'Favorite'),
    );
  });
});
