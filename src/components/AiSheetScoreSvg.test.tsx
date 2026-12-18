import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import type { DetectedMidiNote } from '../audio/midi-encoder';
import { generateChordVoicings } from '../theory/chord-generator';
import { inspectVoicingBadges } from '../theory/voicing-badges';
import { getStandardTunings } from '../utils/preset-toml';
import { AiSheetScoreSvg } from './AiSheetScoreSvg';
import { ChordIntervalStrip } from './ChordIntervalStrip';
import { MiniChordPianoSvg } from './MiniChordPianoSvg';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];

describe(`[${INSTRUMENT_HASH_PREFIX}score-svg] Нотная партитура ИИ (AiSheetScoreSvg) и шкала интервалов (ChordIntervalStrip)`, () => {
  test('Отрисовывает скрипичный ключ 8vb (𝄞), размер 4/4, темп и аккорды для диапазона укулеле', () => {
    // 4 восьмые ноты в 1-м такте (шаг 0.25 сек при 120 BPM) -> должны объединиться общим ребром вязки
    const ukeNotes: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 0.24, pitchMidi: 60, amplitude: 0.8 },
      { startTimeSec: 0.25, durationSec: 0.24, pitchMidi: 64, amplitude: 0.8 },
      { startTimeSec: 0.5, durationSec: 0.24, pitchMidi: 67, amplitude: 0.8 },
      { startTimeSec: 0.75, durationSec: 0.24, pitchMidi: 72, amplitude: 0.8 },
    );

    const markup = renderToStaticMarkup(
      <AiSheetScoreSvg
        notes={ukeNotes}
        barChords={Array.of({ barIndex: 0, timeSec: 0, symbol: 'C' })}
        bpm={120}
        startBarIndex={0}
        barsPerPage={4}
        barDurationSec={2.0}
        playheadBarOffsetSec={0.5}
      />,
    );

    expect(markup).toContain('𝄞');
    expect(markup).toContain('= 120');
    expect(markup).toContain('>C<');
    // Ребро вязки (beam) для группы восьмых нот имеет толщину stroke-width="3.2"
    expect(markup).toContain('stroke-width="3.2"');
    // Курсор воспроизведения (#e11d48) отрисован на стану
    expect(markup).toContain('stroke="#e11d48"');
  });

  test('Переключается на басовый ключ (𝄢), если медианная высота нот ниже C3 (MIDI < 48)', () => {
    const bassNotes: DetectedMidiNote[] = Array.of(
      { startTimeSec: 0.0, durationSec: 0.5, pitchMidi: 36, amplitude: 0.85 }, // C2
      { startTimeSec: 0.5, durationSec: 0.5, pitchMidi: 40, amplitude: 0.85 }, // E2
      { startTimeSec: 1.0, durationSec: 0.5, pitchMidi: 43, amplitude: 0.85 }, // G2
    );

    const markup = renderToStaticMarkup(
      <AiSheetScoreSvg
        notes={bassNotes}
        barChords={[]}
        bpm={100}
        startBarIndex={0}
        barsPerPage={4}
        barDurationSec={2.4}
        playheadBarOffsetSec={null}
      />,
    );

    expect(markup).toContain('𝄢');
    expect(markup).not.toContain('𝄞');
  });

  test('ChordIntervalStrip корректно отмечает основной тон, интервалы и бейдж [Нет осн.т.] для формы без тоники', () => {
    // 1. Обычный аккорд C (0-0-0-3): основной тон C выделен ярким оранжевым bg-accent-orange
    const cMarkup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="C"
        frets={Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    expect(cMarkup).toContain('>C<');
    expect(cMarkup).toContain('bg-accent-orange text-bg-primary');

    // 2. Гавайский D7 (2-0-2-0) без основного тона D -> должен отобразить виртуальную тонику и метку "Нет осн.т." / "No root"
    const rootlessD7Markup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="D7"
        frets={Array.of(2, 0, 2, 0) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    expect(rootlessD7Markup).toContain('border-dashed border-accent-orange');
    expect(rootlessD7Markup).toMatch(/Нет осн\.т\.|No root/);

    // 3. Обращение аккорда C (0-7-0-3 в High-G: самая низкая нота E4, а основной тон C5 выше)
    const inversionCMarkup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="C"
        frets={Array.of(0, 7, 0, 3) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    expect(inversionCMarkup).toMatch(/Обращение: самая низкая нота — E|Inversion: lowest note — E/);

    // 3б. Обращение Cm7b5 (3-3-2-3 в High-G: самая низкая нота Eb4): заголовок и шкала оба используют Eb, а не D#
    const cm7b5InversionMarkup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="Cm7b5"
        frets={Array.of(3, 3, 2, 3) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    expect(cm7b5InversionMarkup).toMatch(
      /Обращение: самая низкая нота — Eb|Inversion: lowest note — Eb/,
    );
    expect(cm7b5InversionMarkup).toContain('>Eb<');
    expect(cm7b5InversionMarkup).not.toMatch(/самая низкая нота — D#|lowest note — D#/);

    // 4. Диезный полууменьшённый аккорд D#m7b5 (энгармонизм Ebm7b5) должен корректно строить шкалу интервалов
    const dSharpHalfDimMarkup = renderToStaticMarkup(
      <ChordIntervalStrip
        chordSymbol="D#m7b5"
        frets={Array.of(2, 3, 2, 4) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
      />,
    );
    expect(dSharpHalfDimMarkup).toContain('>D#m7b5<');
    expect(dSharpHalfDimMarkup).toContain('>D#<');
    expect(dSharpHalfDimMarkup).toContain('bg-accent-orange text-bg-primary');
  });

  test('MiniChordPianoSvg отображает зелёный квадрат (✓) для полных аккордов и красный (✕) с подписью пропущенных ступеней для неполных', () => {
    // 1. Полный аккорд C (0-0-0-3 -> G4, C4, E4, C5: присутствуют все 3 ноты C, E, G) -> зелёный индикатор ✓
    const completeCMarkup = renderToStaticMarkup(
      <MiniChordPianoSvg
        chordSymbol="C"
        frets={Array.of(0, 0, 0, 3) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
        locale="ru"
      />,
    );
    expect(completeCMarkup).toContain('bg-accent-green');
    expect(completeCMarkup).toContain('>✓<');
    expect(completeCMarkup).toContain('Полный аккорд на фортепиано: все ноты аккорда присутствуют');
    expect(completeCMarkup).not.toContain('var(--accent-red)');

    // 2. Гавайский D7 (2-0-2-0 -> A4, C4, F#4, A4: отсутствует D — основной тон) -> красный индикатор ✕ и красная клавиша
    const omittedRootD7Markup = renderToStaticMarkup(
      <MiniChordPianoSvg
        chordSymbol="D7"
        frets={Array.of(2, 0, 2, 0) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
        locale="ru"
      />,
    );
    expect(omittedRootD7Markup).toContain('bg-accent-red');
    expect(omittedRootD7Markup).toContain('>✕<');
    expect(omittedRootD7Markup).toContain('var(--accent-red)');
    expect(omittedRootD7Markup).toContain('D (основной тон)');

    // 3. Fmaj7 без квинты (2-4-1-0 -> A4, E4, F4, A4: отсутствует C — квинта) -> красный индикатор ✕ и подпись C (квинта)
    const omittedFifthFmaj7Markup = renderToStaticMarkup(
      <MiniChordPianoSvg
        chordSymbol="Fmaj7"
        frets={Array.of(2, 4, 1, 0) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
        locale="ru"
      />,
    );
    expect(omittedFifthFmaj7Markup).toContain('bg-accent-red');
    expect(omittedFifthFmaj7Markup).toContain('>✕<');
    expect(omittedFifthFmaj7Markup).toContain('C (квинта)');

    // 4. Основной вид слева направо на 2 октавах: для Am (2-0-0-0) оранжевый корень A в 1-й октаве (x = 1 + 5 * 12 = 61),
    // а C и E идут правее него во 2-й октаве (x >= 85), без эффекта обращения
    const amRootPositionMarkup = renderToStaticMarkup(
      <MiniChordPianoSvg
        chordSymbol="Am"
        frets={Array.of(2, 0, 0, 0) as unknown as readonly [number, number, number, number]}
        tuningStrings={HIGH_G}
        locale="ru"
      />,
    );
    const rootRectMatch = amRootPositionMarkup.match(
      /<rect[^>]*x="(\d+)"[^>]*fill="var\(--accent-orange\)"/,
    );
    const cyanMatches = Array.from(
      amRootPositionMarkup.matchAll(/<rect[^>]*x="(\d+)"[^>]*fill="var\(--accent-cyan\)"/g),
    );
    const rootX = Number(rootRectMatch?.at(1) ?? -1);
    expect(rootX).toBe(61);
    expect(cyanMatches.length).toBe(2);
    for (const m of cyanMatches) {
      expect(Number(m.at(1) ?? 0)).toBeGreaterThan(rootX);
    }

    // 5. Сложные аккорды на всех 12 тониках (9, 11, 13, 69, m7b5, 7alt, m(maj7)) корректно рендерят 24 клавиши без потерь
    const complexSymbols = Array.of(
      'C9',
      'D#m7b5',
      'G#13',
      'Bb69',
      'F#m(maj7)',
      'B11',
      'A7alt',
      'Ebadd9',
    );
    for (const sym of complexSymbols) {
      const markup = renderToStaticMarkup(
        <MiniChordPianoSvg
          chordSymbol={sym}
          frets={Array.of(0, 0, 0, 0) as unknown as readonly [number, number, number, number]}
          tuningStrings={HIGH_G}
          locale="ru"
        />,
      );
      const rectCount = (markup.match(/<rect\b/g) ?? []).length;
      expect(rectCount).toBe(24);
      expect(markup).toContain('Полный аккорд на фортепиано');
    }
  });

  test('Перекрёстная согласованность ChordIntervalStrip, MiniChordPianoSvg и inspectVoicingBadges (включая Cm6 8-0-8-0)', () => {
    // 1. Точечный кейс со скриншота: Cm6 (8-0-8-0) — основной тон C4 в басу, квинта G отсутствует
    const cm6Frets = Array.of(8, 0, 8, 0) as unknown as readonly [number, number, number, number];
    const cm6Badges = inspectVoicingBadges('Cm6', cm6Frets, HIGH_G);
    expect(cm6Badges.map((b) => b.key)).toEqual(Array.of('no-fifth'));

    const cm6StripMarkup = renderToStaticMarkup(
      <ChordIntervalStrip chordSymbol="Cm6" frets={cm6Frets} tuningStrings={HIGH_G} />,
    );
    // В Cm6 (8-0-8-0) подсвечены только C (Root), Eb (Min 3rd) и A (Maj 6th), а квинта G (Perf 5th) НЕ подсвечена,
    // а переход через октаву (+9 -> +15) свёрнут в карточку "..."
    expect(cm6StripMarkup).toContain('Root');
    expect(cm6StripMarkup).toContain('Min 3rd');
    expect(cm6StripMarkup).toContain('Maj 6th');
    expect(cm6StripMarkup).not.toContain('Perf 5th');
    expect(cm6StripMarkup).toContain('>...</');

    const cm6PianoMarkup = renderToStaticMarkup(
      <MiniChordPianoSvg chordSymbol="Cm6" frets={cm6Frets} tuningStrings={HIGH_G} locale="ru" />,
    );
    expect(cm6PianoMarkup).toContain('bg-accent-red');
    expect(cm6PianoMarkup).toContain('G (квинта)');

    // 2. Массовый инвариант для популярных септаккордов, секстаккордов и нонаккордов:
    // если inspectVoicingBadges сообщает о пропуске ноты (no-root / no-fifth), то MiniChordPianoSvg обязан показать красный индикатор (✕)
    const testChords = Array.of('C', 'Cm6', 'Fmaj7', 'D7', 'G9', 'Am7', 'Dm7b5', 'Bb6', 'E7');
    for (const sym of testChords) {
      const voicings = generateChordVoicings(sym, HIGH_G, 10, { omissionMode: 'all' });
      for (const v of voicings.slice(0, 4)) {
        const badges = inspectVoicingBadges(sym, v.frets, HIGH_G);
        const hasOmissionBadge = badges.some((b) => b.key === 'no-root' || b.key === 'no-fifth');
        const pianoHtml = renderToStaticMarkup(
          <MiniChordPianoSvg
            chordSymbol={sym}
            frets={v.frets}
            tuningStrings={HIGH_G}
            locale="ru"
          />,
        );
        const stripHtml = renderToStaticMarkup(
          <ChordIntervalStrip chordSymbol={sym} frets={v.frets} tuningStrings={HIGH_G} />,
        );

        if (hasOmissionBadge) {
          expect(pianoHtml).toContain('bg-accent-red');
          expect(pianoHtml).toContain('>✕<');
        }
        // Шкала интервалов ни при каких обстоятельствах не должна возвращать пустоту для валидного аккорда
        expect(stripHtml.length).toBeGreaterThan(100);
      }
    }
  });
});
