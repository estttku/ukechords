import { describe, expect, test } from 'bun:test';
import { generateChordVoicings } from '../theory/chord-generator';
import { analyzeChordProgression } from '../theory/progression-analyzer';
import { getStandardTunings } from '../utils/preset-toml';
import { theoryWorkerClient } from './worker-client';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];

describe(`[${INSTRUMENT_HASH_PREFIX}worker] Клиент фонового потока theoryWorkerClient`, () => {
  test('analyzeProgressionAsync возвращает результат, идентичный синхронному analyzeChordProgression', async () => {
    const chain = 'Am F C G';
    const syncRes = analyzeChordProgression(chain, HIGH_G);
    const asyncRes = await theoryWorkerClient.analyzeProgressionAsync(chain, HIGH_G);

    expect(asyncRes.detectedKey).toBe(syncRes.detectedKey);
    expect(asyncRes.keyConfidence).toBe(syncRes.keyConfidence);
    expect(asyncRes.chords.map((c) => c.normalizedSymbol)).toEqual(
      syncRes.chords.map((c) => c.normalizedSymbol),
    );
    expect(asyncRes.chords.map((c) => c.romanNumeral)).toEqual(
      syncRes.chords.map((c) => c.romanNumeral),
    );
  });

  test('generateVoicingsAsync возвращает идентичные аппликатуры с учётом режима omissionMode', async () => {
    const syncVoicings = generateChordVoicings('Cmaj7', HIGH_G, 12, { omissionMode: 'all' });
    const asyncVoicings = await theoryWorkerClient.generateVoicingsAsync('Cmaj7', HIGH_G, {
      omissionMode: 'all',
    });

    expect(asyncVoicings.length).toBe(syncVoicings.length);
    expect(asyncVoicings.map((v) => v.frets)).toEqual(syncVoicings.map((v) => v.frets));
  });
});
