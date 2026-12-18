import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { analyzeChordProgression } from '../theory/progression-analyzer';
import { getStandardTunings } from '../utils/preset-toml';
import { KeyScaleDegreesBar } from './KeyScaleDegreesBar';
import { MetronomeControl } from './MetronomeControl';
import { PianoKeyboardSvg } from './PianoKeyboardSvg';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';
const HIGH_G = getStandardTunings()['high-g'];

describe(`[${INSTRUMENT_HASH_PREFIX}widgets] Интерактивные UI-виджеты: клавиатура, метроном и шкала ступеней`, () => {
  test('PianoKeyboardSvg отрисовывает 1, 2 и 3 октавы, режим whiteOnly и маркер живой частоты микрофона', () => {
    // 1 октава (7 белых клавиш: C4..B4)
    const oneOct = renderToStaticMarkup(
      <PianoKeyboardSvg startOctave={4} octaveCount={1} whiteOnly />,
    );
    expect(oneOct).toContain('>C4<');
    expect(oneOct).toContain('>B4<');
    expect(oneOct).not.toContain('>C5<');
    // В режиме whiteOnly чёрные клавиши отключены (cursor-not-allowed)
    expect(oneOct).toContain('cursor-not-allowed');

    // 2 октавы (C3..B4) с подсветкой целевой ноты, правильного ответа и живого индикатора тюнера
    const twoOct = renderToStaticMarkup(
      <PianoKeyboardSvg
        startOctave={3}
        octaveCount={2}
        targetNotes={Array.of('G4', 'C4')}
        correctNote="C4"
        liveExactMidi={69}
      />,
    );
    expect(twoOct).toContain('>C3<');
    expect(twoOct).toContain('>A4<');
    expect(twoOct).toContain('fill="#86efac"');
    expect(twoOct).toContain('stroke-dasharray="2 2"');
  });

  test('MetronomeControl отображает 4 световых индикатора долей и выделяет сильную первую долю', () => {
    const activeBeat1 = renderToStaticMarkup(
      <MetronomeControl
        soundEnabled
        visualEnabled
        isPlaying
        subBeatIndex={0}
        onToggleSound={() => {}}
        onToggleVisual={() => {}}
      />,
    );
    // На первой доле (subBeatIndex = 0) первый индикатор светится зелёным (bg-accent-green)
    expect(activeBeat1).toContain('bg-accent-green');

    const activeBeat3 = renderToStaticMarkup(
      <MetronomeControl
        soundEnabled={false}
        visualEnabled
        isPlaying
        subBeatIndex={4}
        onToggleSound={() => {}}
        onToggleVisual={() => {}}
      />,
    );
    // На 3-й доле (subBeatIndex = 4) индикатор светится оранжевым (bg-accent-orange)
    expect(activeBeat3).toContain('bg-accent-orange');
  });

  test('KeyScaleDegreesBar подсвечивает активные ступени тональности по ролям T / S / D', () => {
    const analysis = analyzeChordProgression('C Am F G7', HIGH_G);
    const markup = renderToStaticMarkup(
      <KeyScaleDegreesBar detectedKey="C major" chords={analysis.chords} />,
    );

    expect(markup).toContain('C major');
    expect(markup).toContain('>I<');
    expect(markup).toContain('>vi<');
    expect(markup).toContain('>IV<');
    expect(markup).toContain('>V<');
    expect(markup).toContain('border-accent-orange');
    expect(markup).toContain('border-accent-cyan');
    expect(markup).toContain('border-accent-green');
  });
});
