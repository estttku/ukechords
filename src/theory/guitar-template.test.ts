import { describe, expect, test } from 'bun:test';
import { INSTRUMENT_REGISTRY, parseInstrumentAndTabFromHash } from '../types/instrument';
import { collectSoundingChromas } from './test-helpers';

describe('[guitar-template] Шаблон подключения новых инструментов (guitar, balalaika, cigarbox)', () => {
  test('Реестр INSTRUMENT_REGISTRY содержит корректную конфигурацию струн, растяжки и префиксов хеша', () => {
    const uke = INSTRUMENT_REGISTRY.ukulele;
    expect(uke.hashPrefix).toBe('ukulele-');
    expect(uke.stringCount).toBe(4);
    expect(uke.standardTunings['high-g']).toEqual(Array.of('G4', 'C4', 'E4', 'A4'));

    const guitar = INSTRUMENT_REGISTRY.guitar;
    expect(guitar.hashPrefix).toBe('guitar-');
    expect(guitar.stringCount).toBe(6);
    expect(guitar.maxFretSpan).toBe(4);
    expect(guitar.standardTunings['standard-e']).toEqual(
      Array.of('E2', 'A2', 'D3', 'G3', 'B3', 'E4'),
    );

    const balalaika = INSTRUMENT_REGISTRY.balalaika;
    expect(balalaika.hashPrefix).toBe('balalaika-');
    expect(balalaika.stringCount).toBe(3);

    const cigarbox = INSTRUMENT_REGISTRY.cigarbox;
    expect(cigarbox.hashPrefix).toBe('cigarbox-');
    expect(cigarbox.stringCount).toBe(3);
  });

  test('parseInstrumentAndTabFromHash корректно маршрутизирует хеши #ukulele-*, #guitar-*, #balalaika-*', () => {
    expect(parseInstrumentAndTabFromHash('#ukulele-chords')).toEqual({
      instrumentId: 'ukulele',
      tabCandidate: 'chords',
    });
    expect(parseInstrumentAndTabFromHash('#guitar-analyzer')).toEqual({
      instrumentId: 'guitar',
      tabCandidate: 'analyzer',
    });
    expect(parseInstrumentAndTabFromHash('#balalaika-scales')).toEqual({
      instrumentId: 'balalaika',
      tabCandidate: 'scales',
    });
    expect(parseInstrumentAndTabFromHash('#cigarbox-tuner')).toEqual({
      instrumentId: 'cigarbox',
      tabCandidate: 'tuner',
    });
    expect(parseInstrumentAndTabFromHash('#unknown-tab')).toBeNull();
  });

  test('Универсальный хелпер collectSoundingChromas корректно работает на 6-струнной гитаре и 3-струнной балалайке', () => {
    // Открытый аккорд Em на 6-струнной гитаре: [0, 2, 2, 0, 0, 0] -> ноты E, B, G (chromas: 4, 11, 7)
    const guitarStandard = INSTRUMENT_REGISTRY.guitar.standardTunings['standard-e'] ?? [];
    const emGuitarChromas = collectSoundingChromas(Array.of(0, 2, 2, 0, 0, 0), guitarStandard);
    expect(Array.from(emGuitarChromas).sort((a, b) => a - b)).toEqual(Array.of(4, 7, 11));

    // Открытый аккорд Am на 3-струнной балалайке прима (E4-E4-A4): [0, 0, 0] -> ноты E, A (chromas: 4, 9)
    const balalaikaPrima = INSTRUMENT_REGISTRY.balalaika.standardTunings['prima-academic'] ?? [];
    const amBalalaikaChromas = collectSoundingChromas(Array.of(0, 0, 0), balalaikaPrima);
    expect(Array.from(amBalalaikaChromas).sort((a, b) => a - b)).toEqual(Array.of(4, 9));
  });
});
