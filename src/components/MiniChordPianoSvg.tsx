import { Chord, Interval, Note } from '@tonaljs/tonal';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';

interface MiniChordPianoSvgProps {
  chordSymbol: string;
  frets: readonly [number, number, number, number];
  tuningStrings: readonly [string, string, string, string];
  locale: 'ru' | 'en';
}

const WHITE_OFFSETS = Array.of(0, 2, 4, 5, 7, 9, 11);
const BLACK_ITEMS = Array.of(
  { offset: 1, afterWhiteIdx: 0 },
  { offset: 3, afterWhiteIdx: 1 },
  { offset: 6, afterWhiteIdx: 3 },
  { offset: 8, afterWhiteIdx: 4 },
  { offset: 10, afterWhiteIdx: 5 },
);

const INTERVAL_ROLE_RU: Record<string, string> = {
  '1P': 'основной тон',
  '1A': 'увеличенная прима',
  '2d': 'уменьшённая секунда',
  '2m': 'малая секунда',
  '2M': 'большая секунда',
  '2A': 'увеличенная секунда',
  '3d': 'уменьшённая терция',
  '3m': 'малая терция',
  '3M': 'большая терция',
  '3A': 'увеличенная терция',
  '4d': 'уменьшённая кварта',
  '4P': 'чистая кварта',
  '4A': 'увеличенная кварта / тритон',
  '5d': 'уменьшённая квинта',
  '5P': 'квинта',
  '5A': 'увеличенная квинта',
  '6d': 'уменьшённая секста',
  '6m': 'малая секста',
  '6M': 'большая секста',
  '6A': 'увеличенная секста',
  '7d': 'уменьшённая септима',
  '7m': 'малая септима',
  '7M': 'большая септима',
  '8d': 'уменьшённая октава',
  '8P': 'октава',
  '8A': 'увеличенная октава',
  '9d': 'уменьшённая нона',
  '9m': 'малая нона (♭9)',
  '9M': 'большая нона (9)',
  '9A': 'повышенная нона (♯9)',
  '10d': 'уменьшённая децима',
  '10m': 'малая децима',
  '10M': 'большая децима',
  '10A': 'увеличенная децима',
  '11d': 'уменьшённая ундецима',
  '11P': 'чистая ундецима (11)',
  '11A': 'повышенная ундецима (♯11)',
  '13d': 'уменьшённая терцдецима',
  '13m': 'малая терцдецима (♭13)',
  '13M': 'большая терцдецима (13)',
  '13A': 'увеличенная терцдецима (♯13)',
  '14m': 'малая квартдецима',
  '14M': 'большая квартдецима',
  '15P': 'квинтдецима (двойная октава)',
};

const INTERVAL_ROLE_EN: Record<string, string> = {
  '1P': 'root',
  '1A': 'augmented unison',
  '2d': 'diminished 2nd',
  '2m': 'minor 2nd',
  '2M': 'major 2nd',
  '2A': 'augmented 2nd',
  '3d': 'diminished 3rd',
  '3m': 'minor 3rd',
  '3M': 'major 3rd',
  '3A': 'augmented 3rd',
  '4d': 'diminished 4th',
  '4P': 'perfect 4th',
  '4A': 'tritone (#4)',
  '5d': 'diminished 5th',
  '5P': '5th',
  '5A': 'augmented 5th',
  '6d': 'diminished 6th',
  '6m': 'minor 6th',
  '6M': 'major 6th',
  '6A': 'augmented 6th',
  '7d': 'diminished 7th',
  '7m': 'minor 7th',
  '7M': 'major 7th',
  '8d': 'diminished octave',
  '8P': 'octave',
  '8A': 'augmented octave',
  '9d': 'diminished 9th',
  '9m': 'flat 9th (♭9)',
  '9M': '9th',
  '9A': 'sharp 9th (♯9)',
  '10d': 'diminished 10th',
  '10m': 'minor 10th',
  '10M': 'major 10th',
  '10A': 'augmented 10th',
  '11d': 'diminished 11th',
  '11P': '11th',
  '11A': 'sharp 11th (♯11)',
  '13d': 'diminished 13th',
  '13m': 'flat 13th (♭13)',
  '13M': '13th',
  '13A': 'augmented 13th (♯13)',
  '14m': 'minor 14th',
  '14M': 'major 14th',
  '15P': 'double octave',
};

/**
 * Разбирает аккорд через Tonal с автоматическим энгармоническим пересчётом тоники (например, D#m7b5 -> Ebm7b5).
 */
export function parseChordWithEnharmonicFallback(rawSymbol: string): {
  tonic: string;
  notes: string[];
  intervals: string[];
  empty: boolean;
} {
  const baseSymbol = (rawSymbol.split('/').at(0) ?? rawSymbol)
    .replace(/m\((?:maj7|M7)\)/g, 'mMaj7')
    .replace(/\(([^)]+)\)/g, '$1');

  const direct = Chord.get(baseSymbol);
  if (!direct.empty && direct.tonic) {
    return {
      tonic: direct.tonic,
      notes: direct.notes,
      intervals: direct.intervals,
      empty: false,
    };
  }

  const rootMatch = baseSymbol.match(/^([A-G][#b]?)(.*)$/);
  if (!rootMatch) {
    return { tonic: '', notes: [], intervals: [], empty: true };
  }

  const origRoot = rootMatch[1] ?? '';
  const suffix = rootMatch[2] ?? '';
  const enharmonicRoot = Note.enharmonic(origRoot);
  if (!enharmonicRoot || enharmonicRoot === origRoot) {
    return { tonic: '', notes: [], intervals: [], empty: true };
  }

  const fallback = Chord.get(`${enharmonicRoot}${suffix}`);
  if (fallback.empty || !fallback.tonic) {
    return { tonic: '', notes: [], intervals: [], empty: true };
  }

  const shiftedNotes = fallback.intervals.map((iv) => {
    const transposed = Note.transpose(`${origRoot}4`, iv);
    return (
      Note.pitchClass(transposed) ||
      Note.pitchClass(Note.fromMidiSharps(Note.midi(transposed) ?? 60))
    );
  });

  return {
    tonic: origRoot,
    notes: shiftedNotes,
    intervals: fallback.intervals,
    empty: false,
  };
}

/**
 * Вычисляет индекс клавиши на 2-октавной клавиатуре (0..23), сохраняя основной вид и не выходя за правый край.
 */
function resolvePianoKeyOffset(
  rootChroma: number,
  noteChroma: number,
  intervalCode: string,
  occupiedOffsets: ReadonlySet<number>,
): number {
  const semitonesFromInterval = Interval.semitones(intervalCode);
  const rawDistance =
    semitonesFromInterval !== undefined && semitonesFromInterval >= 0
      ? semitonesFromInterval
      : (((noteChroma - rootChroma) % 12) + 12) % 12;

  let keyOffset = rootChroma + rawDistance;
  // Если составной интервал (9, 11, 13) выходит за правый край 2-й октавы (24 клавиши), опускаем на октаву вниз
  while (keyOffset >= 24) {
    keyOffset -= 12;
  }
  if (occupiedOffsets.has(keyOffset) && keyOffset + 12 < 24) {
    keyOffset += 12;
  }
  return keyOffset;
}

/**
 * Отрисовывает компактную фортепианную мини-клавиатуру (2 октавы) с построением аккорда в основном виде слева направо от тоники.
 */
export function MiniChordPianoSvg({
  chordSymbol,
  frets,
  tuningStrings,
  locale,
}: MiniChordPianoSvgProps): ReactNode {
  const [clickedKeyOffset, setClickedKeyOffset] = useState<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  const parsed = parseChordWithEnharmonicFallback(chordSymbol);
  if (parsed.empty || !parsed.tonic) {
    return null;
  }

  const rootChroma = Note.chroma(parsed.tonic) ?? 0;
  const roleDict = locale === 'ru' ? INTERVAL_ROLE_RU : INTERVAL_ROLE_EN;
  const octaveCount = 2;

  // Строим аккорд в основном виде слева направо от тоники в пределах 24 клавиш (0..23)
  const expectedByKeyOffset = new Map<
    number,
    { chroma: number; noteLabel: string; roleLabel: string }
  >();
  const occupiedOffsets = new Set<number>();

  parsed.notes.forEach((n, idx) => {
    const ch = Note.chroma(n);
    const iv = parsed.intervals.at(idx) ?? '';
    if (ch !== undefined) {
      const keyOffset = resolvePianoKeyOffset(rootChroma, ch, iv, occupiedOffsets);
      if (keyOffset >= 0 && keyOffset < octaveCount * 12 && !expectedByKeyOffset.has(keyOffset)) {
        occupiedOffsets.add(keyOffset);
        expectedByKeyOffset.set(keyOffset, {
          chroma: ch,
          noteLabel: Note.pitchClass(n) || n,
          roleLabel: roleDict[iv] ?? iv,
        });
      }
    }
  });

  // Классы высот, реально звучащие в выбранной аппликатуре на укулеле
  const soundingChromas = new Set<number>();
  for (let s = 0; s < 4; s += 1) {
    const f = frets[s] ?? -1;
    if (f >= 0) {
      const midi = getNoteMidiCached(tuningStrings[s] ?? 'C4') + f;
      soundingChromas.add(((midi % 12) + 12) % 12);
    }
  }

  const omittedDescriptions: string[] = [];
  for (const info of expectedByKeyOffset.values()) {
    if (!soundingChromas.has(info.chroma)) {
      omittedDescriptions.push(
        info.roleLabel ? `${info.noteLabel} (${info.roleLabel})` : info.noteLabel,
      );
    }
  }

  const isCompleteChord = omittedDescriptions.length === 0;

  const tooltipText = isCompleteChord
    ? locale === 'ru'
      ? 'Полный аккорд на фортепиано: все ноты аккорда присутствуют в аппликатуре'
      : 'Full piano chord: all chord tones are present in this voicing'
    : locale === 'ru'
      ? `Полный аккорд на фортепиано. Отсутствуют на укулеле (выделены красным): ${omittedDescriptions.join(', ')}`
      : `Full piano chord. Omitted on ukulele (highlighted in red): ${omittedDescriptions.join(', ')}`;

  const whiteKeyW = 12;
  const whiteKeyH = 48;
  const blackKeyW = 7.5;
  const blackKeyH = 29;
  const totalWidth = 7 * octaveCount * whiteKeyW;
  const startOctave = 4;

  const playChordTone = (keyOffset: number): void => {
    setClickedKeyOffset(keyOffset);
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = window.setTimeout(() => {
      setClickedKeyOffset(null);
    }, 140);

    const midi = (startOctave + 1) * 12 + keyOffset;
    void ukuleleSynth.playFrequency(midiToFrequency(midi), 0, 0.26);
  };

  return (
    <div
      data-tip={tooltipText}
      data-tip-align="right"
      className="h-[60px] inline-flex items-center gap-1.5 px-1.5 rounded border border-border-subtle bg-bg-primary cursor-help shrink-0"
    >
      {/* Квадратный индикатор полноты аккорда (38x38px, стилистически симметричный кнопке справа) */}
      <span
        role="img"
        aria-label={isCompleteChord ? 'complete' : 'omitted'}
        style={{ width: `${whiteKeyH}px`, height: `${whiteKeyH}px` }}
        className={`inline-flex items-center justify-center rounded border text-lg font-bold leading-none select-none shrink-0 ${
          isCompleteChord
            ? 'border-accent-green/45 bg-accent-green/15 text-accent-green'
            : 'border-accent-red/45 bg-accent-red/15 text-accent-red'
        }`}
      >
        {isCompleteChord ? '✓' : '✕'}
      </span>

      <svg
        width={totalWidth + 2}
        height={whiteKeyH + 2}
        viewBox={`0 0 ${totalWidth + 2} ${whiteKeyH + 2}`}
        className="select-none block"
      >
        {/* Белые клавиши (2 октавы) */}
        {Array.from({ length: octaveCount }, (_, octIdx) =>
          WHITE_OFFSETS.map((semitone, wIdx) => {
            const globalWhiteIdx = octIdx * 7 + wIdx;
            const keyOffset = octIdx * 12 + semitone;
            const x = 1 + globalWhiteIdx * whiteKeyW;
            const expectedInfo = expectedByKeyOffset.get(keyOffset);
            const isExpected = expectedInfo !== undefined;
            const isSounding = isExpected && soundingChromas.has(expectedInfo.chroma);
            const isOmitted = isExpected && !isSounding;
            const isRoot = keyOffset === rootChroma && isExpected;

            const isClicked = clickedKeyOffset === keyOffset;
            let fill = '#ffffff';
            if (isClicked) fill = '#86efac';
            else if (isOmitted) fill = 'var(--accent-red)';
            else if (isRoot && isSounding) fill = 'var(--accent-orange)';
            else if (isExpected && isSounding) fill = 'var(--accent-cyan)';

            return (
              <rect
                key={`mw-${keyOffset}`}
                x={x}
                y={1}
                width={whiteKeyW}
                height={whiteKeyH}
                rx={1.5}
                fill={fill}
                stroke="#64748b"
                strokeWidth={0.9}
                onPointerDown={() => playChordTone(keyOffset)}
                className="cursor-pointer"
              />
            );
          }),
        )}

        {/* Чёрные клавиши (2 октавы) */}
        {Array.from({ length: octaveCount }, (_, octIdx) =>
          BLACK_ITEMS.map((item) => {
            const globalWhiteIdx = octIdx * 7 + item.afterWhiteIdx;
            const keyOffset = octIdx * 12 + item.offset;
            const x = 1 + (globalWhiteIdx + 1) * whiteKeyW - blackKeyW / 2;
            const expectedInfo = expectedByKeyOffset.get(keyOffset);
            const isExpected = expectedInfo !== undefined;
            const isSounding = isExpected && soundingChromas.has(expectedInfo.chroma);
            const isOmitted = isExpected && !isSounding;
            const isRoot = item.offset === rootChroma && isExpected;

            const isClicked = clickedKeyOffset === keyOffset;
            let fill = '#1e293b';
            if (isClicked) fill = '#4ade80';
            else if (isOmitted) fill = 'var(--accent-red)';
            else if (isRoot && isSounding) fill = 'var(--accent-orange)';
            else if (isExpected && isSounding) fill = 'var(--accent-cyan)';

            return (
              <rect
                key={`mb-${keyOffset}`}
                x={x}
                y={1}
                width={blackKeyW}
                height={blackKeyH}
                rx={1.5}
                fill={fill}
                stroke="#0f172a"
                strokeWidth={0.9}
                onPointerDown={() => playChordTone(keyOffset)}
                className="cursor-pointer"
              />
            );
          }),
        )}
      </svg>
    </div>
  );
}
