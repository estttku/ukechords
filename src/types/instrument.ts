export type InstrumentId = 'ukulele' | 'guitar' | 'balalaika' | 'cigarbox';

export interface InstrumentDefinition {
  id: InstrumentId;
  hashPrefix: `${InstrumentId}-`;
  stringCount: number;
  maxFretSpan: number;
  defaultTuningId: string;
  standardTunings: Readonly<Record<string, readonly string[]>>;
}

export const INSTRUMENT_REGISTRY: Readonly<Record<InstrumentId, InstrumentDefinition>> = {
  ukulele: {
    id: 'ukulele',
    hashPrefix: 'ukulele-',
    stringCount: 4,
    maxFretSpan: 3,
    defaultTuningId: 'high-g',
    standardTunings: {
      'high-g': Array.of('G4', 'C4', 'E4', 'A4'),
      'low-g': Array.of('G3', 'C4', 'E4', 'A4'),
      baritone: Array.of('D3', 'G3', 'B3', 'E4'),
      'd-tuning': Array.of('A4', 'D4', 'F#4', 'B4'),
    },
  },
  guitar: {
    id: 'guitar',
    hashPrefix: 'guitar-',
    stringCount: 6,
    maxFretSpan: 4,
    defaultTuningId: 'standard-e',
    standardTunings: {
      'standard-e': Array.of('E2', 'A2', 'D3', 'G3', 'B3', 'E4'),
      'drop-d': Array.of('D2', 'A2', 'D3', 'G3', 'B3', 'E4'),
      'open-g': Array.of('D2', 'G2', 'D3', 'G3', 'B3', 'D4'),
    },
  },
  balalaika: {
    id: 'balalaika',
    hashPrefix: 'balalaika-',
    stringCount: 3,
    maxFretSpan: 4,
    defaultTuningId: 'prima-academic',
    standardTunings: {
      'prima-academic': Array.of('E4', 'E4', 'A4'),
      'prima-folk': Array.of('C4', 'E4', 'G4'),
    },
  },
  cigarbox: {
    id: 'cigarbox',
    hashPrefix: 'cigarbox-',
    stringCount: 3,
    maxFretSpan: 4,
    defaultTuningId: 'open-g-cbg',
    standardTunings: {
      'open-g-cbg': Array.of('G3', 'D4', 'G4'),
      'open-d-cbg': Array.of('D3', 'A3', 'D4'),
    },
  },
};

const SUPPORTED_INSTRUMENT_IDS = Array.of<InstrumentId>(
  'ukulele',
  'guitar',
  'balalaika',
  'cigarbox',
);

/**
 * Разбирает пару (инструмент, вкладка) из URL-хеша вида #<instrument>-<tab>.
 */
export function parseInstrumentAndTabFromHash(
  rawHash: string,
): { instrumentId: InstrumentId; tabCandidate: string } | null {
  const cleaned = rawHash.replace(/^#\/?/, '').trim().toLowerCase();
  for (const instId of SUPPORTED_INSTRUMENT_IDS) {
    const prefix = `${instId}-`;
    if (cleaned.startsWith(prefix)) {
      return {
        instrumentId: instId,
        tabCandidate: cleaned.slice(prefix.length),
      };
    }
  }
  return null;
}
