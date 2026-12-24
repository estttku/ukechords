import { Interval, Note } from '@tonaljs/tonal';
import { Guitar, Piano, Volume2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { formatFullChordSymbol } from '../theory/chord-catalog';
import { describeChordFullName, describeIntervalLabel } from '../theory/chord-substitutions';
import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';
import { MiniChordPianoSvg, parseChordWithEnharmonicFallback } from './MiniChordPianoSvg';

interface ChordIntervalStripProps {
  chordSymbol: string;
  frets: readonly [number, number, number, number];
  tuningStrings: readonly [string, string, string, string];
  onClose?: () => void;
}

const INTERVAL_NAMES_RU: Record<string, string> = {
  '1P': 'Осн. тон',
  '1A': 'Ув. прима',
  '2d': 'Ум. сек.',
  '2m': 'Мал. сек.',
  '2M': 'Бол. сек.',
  '2A': 'Ув. сек.',
  '3d': 'Ум. терция',
  '3m': 'Мал. терция',
  '3M': 'Бол. терция',
  '3A': 'Ув. терция',
  '4d': 'Ум. кварта',
  '4P': 'Чист. кварта',
  '4A': 'Тритон (#4)',
  '5d': 'Ум. квинта',
  '5P': 'Чист. квинта',
  '5A': 'Ув. квинта',
  '6d': 'Ум. секста',
  '6m': 'Мал. секста',
  '6M': 'Бол. секста',
  '6A': 'Ув. секста',
  '7d': 'Ум. септима',
  '7m': 'Мал. септима',
  '7M': 'Бол. септима',
  '8d': 'Ум. октава',
  '8P': 'Октава',
  '8A': 'Ув. октава',
  '9d': 'Ум. нона',
  '9m': 'Мал. нона',
  '9M': 'Бол. нона',
  '9A': 'Ув. нона',
  '10d': 'Ум. децима',
  '10m': 'Мал. децима',
  '10M': 'Бол. децима',
  '10A': 'Ув. децима',
  '11d': 'Ум. ундец.',
  '11P': 'Ундецима',
  '11A': 'Ув. ундец.',
  '13d': 'Ум. терцдец.',
  '13m': 'Мал. терцдец.',
  '13M': 'Бол. терцдец.',
  '13A': 'Ув. терцдец.',
  '14m': 'Мал. квартдец.',
  '14M': 'Бол. квартдец.',
  '15P': 'Квинтдецима',
};

const INTERVAL_NAMES_EN: Record<string, string> = {
  '1P': 'Root',
  '1A': 'Aug 1st',
  '2d': 'Dim 2nd',
  '2m': 'Min 2nd',
  '2M': 'Maj 2nd',
  '2A': 'Aug 2nd',
  '3d': 'Dim 3rd',
  '3m': 'Min 3rd',
  '3M': 'Maj 3rd',
  '3A': 'Aug 3rd',
  '4d': 'Dim 4th',
  '4P': 'Perf 4th',
  '4A': 'Tritone (#4)',
  '5d': 'Dim 5th',
  '5P': 'Perf 5th',
  '5A': 'Aug 5th',
  '6d': 'Dim 6th',
  '6m': 'Min 6th',
  '6M': 'Maj 6th',
  '6A': 'Aug 6th',
  '7d': 'Dim 7th',
  '7m': 'Min 7th',
  '7M': 'Maj 7th',
  '8d': 'Dim 8th',
  '8P': 'Octave',
  '8A': 'Aug 8th',
  '9d': 'Dim 9th',
  '9m': 'Min 9th',
  '9M': 'Maj 9th',
  '9A': 'Aug 9th',
  '10d': 'Dim 10th',
  '10m': 'Min 10th',
  '10M': 'Maj 10th',
  '10A': 'Aug 10th',
  '11d': 'Dim 11th',
  '11P': 'Perf 11th',
  '11A': 'Aug 11th',
  '13d': 'Dim 13th',
  '13m': 'Min 13th',
  '13M': 'Maj 13th',
  '13A': 'Aug 13th',
  '14m': 'Min 14th',
  '14M': 'Maj 14th',
  '15P': 'Double Oct',
};

/**
 * Возвращает индивидуальные классы цвета карточки и нижней подписи по коду интервала (октавные дубли одного интервала совпадают по цвету).
 */
function getIntervalToneClasses(intervalCode: string): {
  card: string;
  badge: string;
} {
  if (/^(?:2|9)/.test(intervalCode)) {
    return {
      card: 'border-accent-teal bg-accent-teal/20 text-fg-primary font-bold',
      badge: 'border-accent-teal/50 bg-accent-teal/10 text-accent-teal font-semibold',
    };
  }
  if (/^(?:4|5|11)/.test(intervalCode)) {
    return {
      card: 'border-accent-green bg-accent-green/20 text-fg-primary font-bold',
      badge: 'border-accent-green/50 bg-accent-green/10 text-accent-green font-semibold',
    };
  }
  if (/^(?:6|13)/.test(intervalCode)) {
    return {
      card: 'border-accent-purple bg-accent-purple/20 text-fg-primary font-bold',
      badge: 'border-accent-purple/50 bg-accent-purple/10 text-accent-purple font-semibold',
    };
  }
  if (/^7/.test(intervalCode)) {
    return {
      card: 'border-accent-pink bg-accent-pink/20 text-fg-primary font-bold',
      badge: 'border-accent-pink/50 bg-accent-pink/10 text-accent-pink font-semibold',
    };
  }
  return {
    card: 'border-accent-cyan bg-accent-cyan/20 text-fg-primary font-bold',
    badge: 'border-accent-cyan/50 bg-accent-cyan/10 text-accent-cyan font-semibold',
  };
}

function formatSemitoneTip(semi: number, locale: 'ru' | 'en'): string {
  const absVal = Math.abs(semi);
  const sign = semi > 0 ? '+' : semi < 0 ? '-' : '';
  if (locale === 'en') {
    return `${sign}${absVal} ${absVal === 1 ? 'semitone' : 'semitones'}`;
  }
  const mod10 = absVal % 10;
  const mod100 = absVal % 100;
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'полутон'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'полутона'
        : 'полутонов';
  return `${sign}${absVal} ${word}`;
}

type RenderStripSlot = { kind: 'semitone'; offset: number } | { kind: 'ellipsis'; id: string };

const MIN_VISIBLE_SLOTS = 13;

/**
 * Отображает однострочную шкалу полутонов выбранного аккорда со стабильной высотой и компактным пропуском при выходе за октаву.
 */
export function ChordIntervalStrip({
  chordSymbol,
  frets,
  tuningStrings,
  onClose,
}: ChordIntervalStripProps): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const { t } = createTranslator(locale);
  const parsed = parseChordWithEnharmonicFallback(chordSymbol);
  if (parsed.empty || !parsed.tonic) {
    return null;
  }

  const rootChroma = Note.chroma(parsed.tonic) ?? 0;
  const chordHasFlats =
    parsed.tonic.includes('b') || parsed.tonic === 'F' || parsed.notes.some((n) => n.includes('b'));
  const chordHasSharps = parsed.tonic.includes('#') || parsed.notes.some((n) => n.includes('#'));
  const preferFlats = chordHasFlats && !chordHasSharps;
  const shortDict = locale === 'ru' ? INTERVAL_NAMES_RU : INTERVAL_NAMES_EN;

  const chromaToInterval = new Map<number, { interval: string; note: string; label: string }>();
  parsed.intervals.forEach((iv, idx) => {
    const transposed = Note.transpose(`${parsed.tonic}4`, iv);
    const ch = Note.chroma(transposed);
    if (ch !== undefined && !chromaToInterval.has(ch)) {
      const noteName = parsed.notes.at(idx) ?? Note.pitchClass(transposed);
      chromaToInterval.set(ch, {
        interval: iv,
        note: noteName,
        label: shortDict[iv] ?? iv,
      });
    }
  });

  const soundingMidis: number[] = [];
  for (let s = 0; s < 4; s += 1) {
    const f = frets[s] ?? -1;
    if (f >= 0) {
      soundingMidis.push(getNoteMidiCached(tuningStrings[s] ?? 'C4') + f);
    }
  }
  soundingMidis.sort((a, b) => a - b);

  const lowestMidi = soundingMidis.at(0) ?? getNoteMidiCached(`${parsed.tonic}4`);
  const highestMidi = soundingMidis.at(-1) ?? lowestMidi + 11;
  const lowestChroma = ((lowestMidi % 12) + 12) % 12;

  const soundingChromas = new Set(soundingMidis.map((m) => ((m % 12) + 12) % 12));
  const soundingRoots = soundingMidis.filter((m) => ((m % 12) + 12) % 12 === rootChroma);
  const isRootless = soundingMidis.length > 0 && soundingRoots.length === 0;
  const isInversion = soundingMidis.length > 0 && !isRootless && lowestChroma !== rootChroma;
  const hasOmittedTones =
    soundingMidis.length > 0 &&
    Array.from(chromaToInterval.keys()).some((ch) => !soundingChromas.has(ch));

  const lowestChordTone = chromaToInterval.get(lowestChroma);
  const bassNoteName = lowestChordTone
    ? lowestChordTone.note
    : Note.pitchClass(preferFlats ? Note.fromMidi(lowestMidi) : Note.fromMidiSharps(lowestMidi));

  const actualRootMidi =
    soundingRoots.at(0) ??
    (() => {
      let candidate = lowestMidi;
      while (((candidate % 12) + 12) % 12 !== rootChroma) {
        candidate -= 1;
      }
      return candidate;
    })();

  const hasCustomLayout = isInversion || isRootless || hasOmittedTones;
  const startMidi = hasCustomLayout ? Math.min(lowestMidi, actualRootMidi) : actualRootMidi;
  const endMidi = hasCustomLayout
    ? Math.max(highestMidi, actualRootMidi)
    : Math.max(actualRootMidi + 11, highestMidi);

  const soundingMidiSet = new Set(soundingMidis);

  const rawOffsets: number[] = [];
  for (let m = startMidi; m <= endMidi; m += 1) {
    rawOffsets.push(m - actualRootMidi);
  }

  const pinnedOffsets = new Set<number>(Array.of(0));
  for (const m of soundingMidis) {
    const off = m - actualRootMidi;
    // Октавный дубль основного тона (+12 / -12) не закрепляем, чтобы не разбивать единый пропуск "..."
    if (off !== 0 && off % 12 === 0) {
      continue;
    }
    pinnedOffsets.add(off);
  }

  const hasPositiveOctaveJump = rawOffsets.some((off) => off > 12);
  const hasNegativeOctaveJump = rawOffsets.some((off) => off < -12);

  const negInsideOctave = Array.from(pinnedOffsets).filter((o) => o < 0 && o > -12);
  const minActiveInsideNeg = negInsideOctave.length > 0 ? Math.min(...negInsideOctave) : 0;

  const posInsideOctave = Array.from(pinnedOffsets).filter((o) => o > 0 && o < 12);
  const maxActiveInsidePos = posInsideOctave.length > 0 ? Math.max(...posInsideOctave) : 0;

  const slots: RenderStripSlot[] = [];
  let i = 0;
  while (i < rawOffsets.length) {
    const off = rawOffsets.at(i) ?? 0;

    if (pinnedOffsets.has(off)) {
      slots.push({ kind: 'semitone', offset: off });
      i += 1;
      continue;
    }

    let j = i;
    while (j < rawOffsets.length && !pinnedOffsets.has(rawOffsets.at(j) ?? 0)) {
      j += 1;
    }
    const gapOffsets = rawOffsets.slice(i, j);
    const gapLen = gapOffsets.length;

    const isTailLeftOfActive = hasNegativeOctaveJump && off < minActiveInsideNeg;
    const isTailRightOfActive = hasPositiveOctaveJump && off > maxActiveInsidePos;

    if ((isTailLeftOfActive || isTailRightOfActive) && gapLen >= 3) {
      slots.push({ kind: 'ellipsis', id: `gap-${off}` });
    } else {
      for (const g of gapOffsets) {
        slots.push({ kind: 'semitone', offset: g });
      }
    }
    i = j;
  }

  let nextAppendOffset = (rawOffsets.at(-1) ?? 0) + 1;
  while (slots.length < MIN_VISIBLE_SLOTS) {
    slots.push({ kind: 'semitone', offset: nextAppendOffset });
    nextAppendOffset += 1;
  }

  /**
   * Вычисляет упорядоченный список MIDI-нот аккорда на мини-клавиатуре фортепиано.
   */
  const collectPianoMidis = (): number[] => {
    const pianoBaseMidi = 60 + rootChroma;
    const pianoMidis: number[] = [];
    const occupied = new Set<number>();

    parsed.intervals.forEach((iv, idx) => {
      const n = parsed.notes.at(idx) ?? '';
      const ch = Note.chroma(n);
      if (ch === undefined) return;
      const semi = Interval.semitones(iv);
      const rawDist = semi !== undefined && semi >= 0 ? semi : (((ch - rootChroma) % 12) + 12) % 12;
      let keyOff = rootChroma + rawDist;
      while (keyOff >= 24) keyOff -= 12;
      if (occupied.has(keyOff) && keyOff + 12 < 24) keyOff += 12;
      occupied.add(keyOff);
      pianoMidis.push(60 + keyOff);
    });

    return pianoMidis.length > 0 ? pianoMidis.sort((a, b) => a - b) : Array.of(pianoBaseMidi);
  };

  /**
   * Воспроизводит полные интервалы аккорда с фортепиано по очереди.
   */
  const handlePlayPianoIntervals = async (): Promise<void> => {
    const ordered = collectPianoMidis();
    for (let idx = 0; idx < ordered.length; idx += 1) {
      const m = ordered.at(idx) ?? 60 + rootChroma;
      await ukuleleSynth.playFrequency(midiToFrequency(m), idx * 0.16, 0.28);
    }
  };

  /**
   * Воспроизводит полный аккорд с фортепиано быстрым перекатом (как боем на многострунном укулеле).
   */
  const handlePlayPianoChord = async (): Promise<void> => {
    const ordered = collectPianoMidis();
    await Promise.all(
      ordered.map((m, idx) => ukuleleSynth.playFrequency(midiToFrequency(m), idx * 0.022, 0.45)),
    );
  };

  /**
   * Воспроизводит реальные ноты выбранной аппликатуры на укулеле по очереди.
   */
  const handlePlayUkuleleIntervals = async (): Promise<void> => {
    const notesToPlay =
      soundingMidis.length > 0
        ? Array.from(new Set(soundingMidis))
        : rawOffsets
            .filter((off) => {
              const ch = (((actualRootMidi + off) % 12) + 12) % 12;
              return chromaToInterval.has(ch);
            })
            .map((off) => actualRootMidi + off);

    for (let idx = 0; idx < notesToPlay.length; idx += 1) {
      const m = notesToPlay.at(idx) ?? actualRootMidi;
      await ukuleleSynth.playFrequency(midiToFrequency(m), idx * 0.16, 0.28);
    }
  };

  /**
   * Воспроизводит всю аппликатуру аккорда на укулеле быстрым боем вниз.
   */
  const handlePlayUkuleleChord = async (): Promise<void> => {
    await ukuleleSynth.playChordVoicing(frets, tuningStrings, 'down', 0.022);
  };

  const subtitleText =
    isRootless || isInversion
      ? locale === 'ru'
        ? `Интервалы в полутонах от основного тона. Обращение: самая низкая нота — ${bassNoteName}`
        : `Semitone intervals from root. Inversion: lowest note — ${bassNoteName}`
      : locale === 'ru'
        ? 'Интервалы в полутонах от основного тона'
        : 'Semitone intervals from root';

  return (
    <section className="no-print relative p-3.5 rounded border border-accent-orange/50 bg-bg-secondary space-y-2.5 font-code text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded bg-accent-orange text-bg-primary font-bold shrink-0">
            {formatFullChordSymbol(chordSymbol)}
          </span>
          <div className="flex flex-col items-start text-left leading-snug">
            <span className="text-fg-primary font-semibold">
              {describeChordFullName(chordSymbol, locale)}
            </span>
            <span className="text-[11px] text-fg-muted">{subtitleText}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <MiniChordPianoSvg
            chordSymbol={chordSymbol}
            frets={frets}
            tuningStrings={tuningStrings}
            locale={locale}
          />

          <div className="grid grid-cols-2 gap-1 shrink-0">
            <button
              type="button"
              data-tip={t('chords_play_piano_intervals_tip')}
              aria-label={t('chords_play_piano_intervals_tip')}
              onClick={() => void handlePlayPianoIntervals()}
              className="p-1.5 rounded border border-accent-cyan/45 bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/20 cursor-pointer flex items-center justify-center"
            >
              <Piano className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-tip={t('chords_play_piano_chord_tip')}
              aria-label={t('chords_play_piano_chord_tip')}
              onClick={() => void handlePlayPianoChord()}
              className="p-1.5 rounded border border-accent-cyan/45 bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/20 cursor-pointer flex items-center justify-center"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-tip={t('chords_play_ukulele_intervals_tip')}
              aria-label={t('chords_play_ukulele_intervals_tip')}
              onClick={() => void handlePlayUkuleleIntervals()}
              className="p-1.5 rounded border border-accent-green/45 bg-accent-green/10 text-accent-green hover:bg-accent-green/20 cursor-pointer flex items-center justify-center"
            >
              <Guitar className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-tip={t('chords_play_ukulele_chord_tip')}
              aria-label={t('chords_play_ukulele_chord_tip')}
              onClick={() => void handlePlayUkuleleChord()}
              className="p-1.5 rounded border border-accent-green/45 bg-accent-green/10 text-accent-green hover:bg-accent-green/20 cursor-pointer flex items-center justify-center"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title={locale === 'ru' ? 'Закрыть разбор' : 'Close'}
              className="absolute top-2 right-2 p-1 rounded border border-border-subtle bg-bg-primary text-fg-muted hover:text-accent-red hover:border-accent-red cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* pt-28 -mt-24 даёт достаточный запас сверху, чтобы трёхстрочные подсказки не обрезались */}
      <div className="overflow-x-scroll pt-28 -mt-24 pb-1.5 pr-2">
        <div
          style={{ gridTemplateColumns: `repeat(${slots.length}, 84px)` }}
          className="grid gap-1 w-max pr-1"
        >
          {slots.map((slot, idx) => {
            if (slot.kind === 'ellipsis') {
              return (
                <div key={slot.id} className="flex flex-col items-center gap-1">
                  <div className="w-full h-[52px] px-1 rounded border border-dashed border-border-subtle bg-bg-primary/50 text-fg-muted flex flex-col items-center justify-center select-none">
                    <span className="text-[11px] opacity-65">...</span>
                    <span className="text-xs font-bold">...</span>
                  </div>
                  <div className="h-[22px]" />
                </div>
              );
            }

            const offset = slot.offset;
            const cellMidi = actualRootMidi + offset;
            const ch = ((cellMidi % 12) + 12) % 12;
            const intervalInfo = chromaToInterval.get(ch);
            const isPrimaryRoot = offset === 0;
            const isWithinRealChordRange = cellMidi >= startMidi && cellMidi <= endMidi;
            const isOctaveRootMilestone =
              isInversion && isWithinRealChordRange && offset !== 0 && offset % 12 === 0;
            const isVirtualRoot = isPrimaryRoot && isRootless;

            const isBrightOrangeCell = isPrimaryRoot && !isVirtualRoot;
            const isMutedOrangeCell = isOctaveRootMilestone && !soundingMidiSet.has(cellMidi);
            const intervalTone = intervalInfo
              ? getIntervalToneClasses(intervalInfo.interval)
              : null;

            const isHighlightedTone =
              isWithinRealChordRange &&
              intervalInfo !== undefined &&
              (offset !== 0 && offset % 12 === 0
                ? isInversion && soundingMidiSet.has(cellMidi)
                : true) &&
              (!hasCustomLayout || soundingMidiSet.has(cellMidi) || isPrimaryRoot);

            const rawNote = preferFlats ? Note.fromMidi(cellMidi) : Note.fromMidiSharps(cellMidi);
            const cellNoteName = intervalInfo ? intervalInfo.note : Note.pitchClass(rawNote);
            const enharmonicSimple = Note.pitchClass(Note.fromMidiSharps(cellMidi));
            const needsEnharmonicHint =
              /(?:##|bb|E#|B#|Fb|Cb)/.test(cellNoteName) &&
              enharmonicSimple &&
              enharmonicSimple !== cellNoteName;

            const tipAlign = idx <= 1 ? 'left' : idx >= slots.length - 2 ? 'right' : undefined;

            const baseCellTip = isVirtualRoot
              ? locale === 'ru'
                ? '1P — Основной тон аккорда (опущен в этой аппликатуре, от него ведётся отсчёт)'
                : '1P — Chord Root (omitted in this voicing, reference point)'
              : isOctaveRootMilestone && !soundingMidiSet.has(cellMidi)
                ? locale === 'ru'
                  ? `${offset > 0 ? `+${offset}` : offset} — Позиция основного тона ${offset < 0 ? 'на октаву ниже' : 'на октаву выше'} (в этом обращении не звучит, основной тон звучит на 0)`
                  : `${offset > 0 ? `+${offset}` : offset} — Root position ${offset < 0 ? 'an octave below' : 'an octave above'} (not sounded in this inversion; root sounds at 0)`
                : isHighlightedTone
                  ? isPrimaryRoot && locale === 'ru'
                    ? '1P — Основной тон аккорда (Root, звучит в этой аппликатуре)'
                    : describeIntervalLabel(intervalInfo.interval, locale)
                  : formatSemitoneTip(offset, locale);

            const enharmonicReasonLine = needsEnharmonicHint
              ? locale === 'ru'
                ? `\n${cellNoteName} = ${enharmonicSimple}: по теории аккорд строится через одну ступень-букву, поэтому для сохранения буквы ступени используется двойной знак (## / bb).`
                : `\n${cellNoteName} = ${enharmonicSimple}: chords are spelled by skipping every other letter name, requiring a double accidental (## / bb) to keep the exact scale degree letter.`
              : '';

            const cellTip = `${baseCellTip}${enharmonicReasonLine}`;

            const isSoundingCell = soundingMidiSet.has(cellMidi);
            const renderHeader = (): ReactNode => {
              if (offset === 0) return <span>0</span>;
              if ((isHighlightedTone || isSoundingCell) && offset < -12) {
                const extra = Math.abs(offset) - 12;
                return (
                  <span>
                    {offset}
                    <span className="opacity-55">(-12-{extra})</span>
                  </span>
                );
              }
              if ((isHighlightedTone || isSoundingCell) && offset > 12) {
                const extra = offset - 12;
                return (
                  <span>
                    +{offset}
                    <span className="opacity-55">(+12+{extra})</span>
                  </span>
                );
              }
              return <span>{offset > 0 ? `+${offset}` : offset}</span>;
            };

            return (
              <div key={`semi-${offset}`} className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => void ukuleleSynth.playFrequency(midiToFrequency(cellMidi), 0, 0.3)}
                  data-tip={cellTip}
                  data-tip-align={tipAlign}
                  className={`w-full h-[52px] px-1 rounded border flex flex-col items-center justify-center cursor-pointer transition-colors ${
                    isVirtualRoot
                      ? 'border-dashed border-accent-orange bg-accent-orange/15 text-accent-orange font-bold'
                      : isBrightOrangeCell
                        ? 'border-accent-orange bg-accent-orange text-bg-primary font-bold shadow-sm'
                        : isMutedOrangeCell
                          ? 'border-accent-orange/50 bg-accent-orange/20 text-accent-orange font-semibold'
                          : isHighlightedTone && intervalTone
                            ? intervalTone.card
                            : 'border-border-subtle bg-bg-primary text-fg-muted/75 hover:border-border-strong'
                  }`}
                >
                  <span className="text-[10.5px] leading-tight whitespace-nowrap">
                    {renderHeader()}
                  </span>
                  <span className="text-xs font-bold mt-0.5 whitespace-nowrap">
                    {cellNoteName}
                    {needsEnharmonicHint && (
                      <span className="opacity-65 font-normal">({enharmonicSimple})</span>
                    )}
                  </span>
                </button>

                {isHighlightedTone ? (
                  <div
                    data-tip={cellTip}
                    data-tip-align={tipAlign}
                    className={`w-full h-[22px] px-0.5 rounded border flex items-center justify-center text-center text-[9.5px] leading-none cursor-help ${
                      isVirtualRoot
                        ? 'border-dashed border-accent-orange/60 bg-accent-orange/10 text-accent-orange font-semibold'
                        : isPrimaryRoot || isOctaveRootMilestone
                          ? 'border-accent-orange/60 bg-accent-orange/15 text-accent-orange font-bold'
                          : (
                              intervalTone?.badge ??
                                'border-accent-cyan/50 bg-accent-cyan/10 text-accent-cyan font-semibold'
                            )
                    }`}
                  >
                    <span className="block truncate">
                      {isVirtualRoot
                        ? locale === 'ru'
                          ? 'Нет осн.т.'
                          : 'No root'
                        : intervalInfo.label}
                    </span>
                  </div>
                ) : (
                  <div className="h-[22px]" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
