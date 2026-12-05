import {
  estimateTempoBpmFromNotes,
  quantizeNotesToSmartGrid,
  snapNotesToMusicalKey,
} from './ai-rhythm-tools';
import type { DetectedMidiNote } from './midi-encoder';

export interface PostProcessSettings {
  enabled: boolean;
  detectTempo: boolean;
  customBpm: number | null;
  noiseFilter: boolean;
  mergeLegato: boolean;
  legatoGapMs: number;
  debounceRetrigger: boolean;
  suppressSemitones: boolean;
  suppressHarmonics: boolean;
  suppressPercussion: boolean;
  graceNoteCleaner: boolean;
  chordChangeDamper: boolean;
  alignStrums: boolean;
  strumAlignMs: number;
  limitPolyphony: boolean;
  normalizeVelocity: boolean;
  quantizeGrid: boolean;
  quantizeStrength: number;
  quantizeBpm: number | null;
  splitBassMelody: boolean;
  bassSplitMidi: number;
  addPercussionTrack: boolean;
  keySnapEnabled: boolean;
  targetKey: string;
}

export const DEFAULT_POST_PROCESS_SETTINGS: PostProcessSettings = {
  enabled: true,
  detectTempo: true,
  customBpm: null,
  noiseFilter: true,
  mergeLegato: true,
  legatoGapMs: 100,
  debounceRetrigger: true,
  suppressSemitones: true,
  suppressHarmonics: true,
  suppressPercussion: true,
  graceNoteCleaner: true,
  chordChangeDamper: true,
  alignStrums: true,
  strumAlignMs: 35,
  limitPolyphony: true,
  normalizeVelocity: true,
  quantizeGrid: false,
  quantizeStrength: 85,
  quantizeBpm: null,
  splitBassMelody: false,
  bassSplitMidi: 55,
  addPercussionTrack: false,
  keySnapEnabled: false,
  targetKey: 'C major',
};

function filterQuietNoise(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  return notes.filter((n) => n.amplitude >= 0.24);
}

function mergeBrokenLegatoNotes(
  notes: readonly DetectedMidiNote[],
  maxGapMs = 75,
): DetectedMidiNote[] {
  const maxGapSec = Math.max(0.01, maxGapMs / 1000);
  const merged: DetectedMidiNote[] = [];
  for (const current of notes) {
    const prevSame = [...merged]
      .reverse()
      .find(
        (m) =>
          m.pitchMidi === current.pitchMidi &&
          current.startTimeSec - (m.startTimeSec + m.durationSec) >= -0.025 &&
          current.startTimeSec - (m.startTimeSec + m.durationSec) <= maxGapSec,
      );

    if (prevSame) {
      const endSec = Math.max(
        prevSame.startTimeSec + prevSame.durationSec,
        current.startTimeSec + current.durationSec,
      );
      prevSame.durationSec = Math.min(2.2, endSec - prevSame.startTimeSec);
      prevSame.amplitude = Math.max(prevSame.amplitude, current.amplitude);
    } else {
      merged.push({ ...current, durationSec: Math.min(2.2, current.durationSec) });
    }
  }
  return merged;
}

function debounceStringRetriggers(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  const result: DetectedMidiNote[] = [];
  for (const current of notes) {
    const tooCloseSame = [...result]
      .reverse()
      .find(
        (m) =>
          m.pitchMidi === current.pitchMidi &&
          Math.abs(current.startTimeSec - m.startTimeSec) < 0.055,
      );

    if (tooCloseSame) {
      tooCloseSame.durationSec = Math.min(
        2.2,
        Math.max(
          tooCloseSame.durationSec,
          current.startTimeSec + current.durationSec - tooCloseSame.startTimeSec,
        ),
      );
      tooCloseSame.amplitude = Math.max(tooCloseSame.amplitude, current.amplitude);
    } else {
      result.push({ ...current });
    }
  }
  return result;
}

function filterSemitoneBleed(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  return notes.filter((candidate) => {
    const hasLouderNeighbor = notes.some((other) => {
      if (other === candidate) return false;
      const startDelta = Math.abs(candidate.startTimeSec - other.startTimeSec);
      if (startDelta > 0.035) return false;
      return (
        Math.abs(candidate.pitchMidi - other.pitchMidi) === 1 &&
        other.amplitude > candidate.amplitude
      );
    });
    return !hasLouderNeighbor;
  });
}

function filterHarmonicOvertones(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  return notes.filter((candidate) => {
    const isOvertone = notes.some((other) => {
      if (other === candidate) return false;
      const startDelta = Math.abs(candidate.startTimeSec - other.startTimeSec);
      if (startDelta > 0.045) return false;
      const diff = candidate.pitchMidi - other.pitchMidi;
      const isHarmonic = diff === 12 || diff === 19 || diff === 24 || diff === 28;
      return isHarmonic && other.amplitude >= candidate.amplitude * 1.25;
    });
    return !isOvertone;
  });
}

function filterPercussiveClusters(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  return notes.filter((candidate) => {
    if (candidate.durationSec > 0.11) return true;
    const simultaneousShort = notes.filter(
      (other) =>
        other.durationSec <= 0.11 && Math.abs(other.startTimeSec - candidate.startTimeSec) <= 0.025,
    );
    return simultaneousShort.length < 5;
  });
}

/**
 * Удаляет случайные короткие призвуки (< 85 мс), задетые внутри звучащего аккорда.
 */
function cleanChordGraceNotes(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  return notes.filter((candidate) => {
    if (candidate.durationSec >= 0.085 || candidate.amplitude >= 0.52) {
      return true;
    }
    const sustainedAround = notes.filter(
      (other) =>
        other !== candidate &&
        other.durationSec >= 0.25 &&
        other.startTimeSec < candidate.startTimeSec - 0.04 &&
        other.startTimeSec + other.durationSec > candidate.startTimeSec + candidate.durationSec,
    );
    return sustainedAround.length < 2;
  });
}

/**
 * Принудительно глушит тянущиеся старые ноты при вступлении нового аккорда (>= 2 одновременных атак).
 */
function dampTailsOnChordChange(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  const damped = notes.map((n) => ({ ...n }));
  for (let i = 0; i < damped.length; i += 1) {
    const anchor = damped.at(i);
    if (!anchor) continue;

    const simultaneousStarts = damped.filter(
      (other) => Math.abs(other.startTimeSec - anchor.startTimeSec) <= 0.03,
    );
    if (simultaneousStarts.length < 2) continue;

    for (let j = 0; j < i; j += 1) {
      const prev = damped.at(j);
      if (!prev) continue;
      if (
        prev.startTimeSec < anchor.startTimeSec - 0.05 &&
        prev.startTimeSec + prev.durationSec > anchor.startTimeSec
      ) {
        prev.durationSec = Math.max(0.06, anchor.startTimeSec - prev.startTimeSec - 0.01);
      }
    }
  }
  return damped;
}

function alignChordStrums(notes: readonly DetectedMidiNote[], windowMs = 35): DetectedMidiNote[] {
  const windowSec = Math.max(0.005, windowMs / 1000);
  const aligned = notes.map((n) => ({ ...n }));
  for (let i = 0; i < aligned.length; i += 1) {
    const anchor = aligned.at(i);
    if (!anchor) continue;
    for (let j = i + 1; j < aligned.length; j += 1) {
      const next = aligned.at(j);
      if (!next) continue;
      const delta = next.startTimeSec - anchor.startTimeSec;
      if (delta > 0 && delta <= windowSec && next.pitchMidi !== anchor.pitchMidi) {
        next.startTimeSec = anchor.startTimeSec;
      } else if (delta > windowSec) {
        break;
      }
    }
  }
  return aligned;
}

function enforceVoicePolyphonyLimit(
  notes: readonly DetectedMidiNote[],
  preset: 'all' | 'ukulele-high-g' | 'ukulele-low-g' | 'ukulele-baritone' | 'guitar' | 'piano',
): DetectedMidiNote[] {
  const maxVoices = preset.startsWith('ukulele') ? 4 : preset === 'guitar' ? 6 : 10;
  const finalNotes: DetectedMidiNote[] = [];

  for (const rawNote of notes) {
    const note = { ...rawNote };
    for (const prev of finalNotes) {
      if (
        prev.pitchMidi === note.pitchMidi &&
        prev.startTimeSec < note.startTimeSec &&
        prev.startTimeSec + prev.durationSec > note.startTimeSec
      ) {
        prev.durationSec = Math.max(0.04, note.startTimeSec - prev.startTimeSec - 0.01);
      }
    }

    const overlapping = finalNotes.filter(
      (active) =>
        active.startTimeSec <= note.startTimeSec + 0.02 &&
        active.startTimeSec + active.durationSec > note.startTimeSec + 0.03,
    );

    if (overlapping.length < maxVoices) {
      finalNotes.push(note);
    } else {
      overlapping.sort((a, b) => a.amplitude - b.amplitude);
      const weakest = overlapping.at(0);
      if (weakest && note.amplitude > weakest.amplitude * 1.25) {
        const idx = finalNotes.indexOf(weakest);
        if (idx >= 0) finalNotes.splice(idx, 1);
        finalNotes.push(note);
      }
    }
  }
  return finalNotes;
}

function normalizeNoteVelocities(notes: readonly DetectedMidiNote[]): DetectedMidiNote[] {
  return notes.map((n) => ({
    ...n,
    amplitude: Math.max(0.45, Math.min(0.88, 0.42 + n.amplitude * 0.52)),
  }));
}

/**
 * Применяет выбранные пользователем этапы постобработки и возвращает очищенные ноты и авто-BPM.
 */
export function applyAiPostProcessing(
  rawNotes: readonly DetectedMidiNote[],
  preset: 'all' | 'ukulele-high-g' | 'ukulele-low-g' | 'ukulele-baritone' | 'guitar' | 'piano',
  settings: PostProcessSettings,
): { notes: DetectedMidiNote[]; detectedBpm: number } {
  if (rawNotes.length === 0) {
    return { notes: [], detectedBpm: 120 };
  }

  let current = [...rawNotes].sort((a, b) => a.startTimeSec - b.startTimeSec);
  const autoBpm = estimateTempoBpmFromNotes(current);
  const resolvedTempoBpm = settings.detectTempo ? (settings.customBpm ?? autoBpm) : 120;
  const effectiveBpm =
    settings.quantizeGrid && settings.quantizeBpm !== null
      ? settings.quantizeBpm
      : resolvedTempoBpm;

  if (!settings.enabled) {
    return { notes: current, detectedBpm: effectiveBpm };
  }

  if (settings.noiseFilter) current = filterQuietNoise(current);
  if (settings.suppressPercussion) current = filterPercussiveClusters(current);
  if (settings.mergeLegato) current = mergeBrokenLegatoNotes(current, settings.legatoGapMs ?? 75);
  if (settings.debounceRetrigger) current = debounceStringRetriggers(current);
  if (settings.suppressSemitones) current = filterSemitoneBleed(current);
  if (settings.suppressHarmonics) current = filterHarmonicOvertones(current);
  if (settings.graceNoteCleaner) current = cleanChordGraceNotes(current);
  if (settings.chordChangeDamper) {
    current = dampTailsOnChordChange(current).filter((n) => n.durationSec >= 0.085);
  }
  if (settings.alignStrums) current = alignChordStrums(current, settings.strumAlignMs ?? 35);
  if (settings.limitPolyphony) current = enforceVoicePolyphonyLimit(current, preset);
  if (settings.keySnapEnabled) current = snapNotesToMusicalKey(current, settings.targetKey);
  if (settings.normalizeVelocity) current = normalizeNoteVelocities(current);
  if (settings.quantizeGrid) {
    current = quantizeNotesToSmartGrid(current, {
      bpm: effectiveBpm,
      strengthPercent: settings.quantizeStrength ?? 85,
      fillShortGaps: true,
    });
  }

  return {
    notes: current.sort((a, b) => a.startTimeSec - b.startTimeSec),
    detectedBpm: effectiveBpm,
  };
}
