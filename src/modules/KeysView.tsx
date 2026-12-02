import { Key } from '@tonaljs/tonal';
import { ArrowRight, Volume2 } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { ukuleleSynth } from '../audio/ukulele-synth';
import { ChordDiagramSvg } from '../components/ChordDiagramSvg';
import { CircleOfFifthsSvg } from '../components/CircleOfFifthsSvg';
import { createTranslator } from '../i18n';
import { useAppStore } from '../store/use-app-store';
import { generateChordVoicings } from '../theory/chord-generator';
import { buildProgressionFromDegrees } from '../theory/chord-substitutions';
import { getStandardTunings } from '../utils/preset-toml';

const KEY_TONICS = Array.of('C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db');

const DEGREE_CADENCES = Array.of(
  { id: 'pop', label: 'Pop Axis (I - V - vi - IV)', numerals: Array.of('I', 'V', 'vi', 'IV') },
  {
    id: 'jazz',
    label: 'Jazz Turnaround (ii7 - V7 - Imaj7)',
    numerals: Array.of('ii7', 'V7', 'Imaj7'),
  },
  { id: '50s', label: '50s Doo-Wop (I - vi - IV - V)', numerals: Array.of('I', 'vi', 'IV', 'V') },
  {
    id: 'andalusian',
    label: 'Andalusian Cadence (vi - V - IV - III)',
    numerals: Array.of('vi', 'V', 'IV', 'III'),
  },
  {
    id: 'canon',
    label: 'Pachelbel Canon (I - V - vi - iii - IV - I - IV - V)',
    numerals: Array.of('I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'),
  },
  {
    id: 'circle',
    label: 'Circle Progression (vi - ii - V - I)',
    numerals: Array.of('vi', 'ii', 'V', 'I'),
  },
  {
    id: 'blues',
    label: 'Quick Blues (I7 - IV7 - I7 - V7)',
    numerals: Array.of('I7', 'IV7', 'I7', 'V7'),
  },
  {
    id: 'royal',
    label: 'Royal Road (IVmaj7 - V7 - iii7 - vi)',
    numerals: Array.of('IVmaj7', 'V7', 'iii7', 'vi'),
  },
  {
    id: 'passamezzo',
    label: 'Passamezzo Moderno / Folk (I - IV - I - V)',
    numerals: Array.of('I', 'IV', 'I', 'V'),
  },
  {
    id: 'rhythm-changes',
    label: 'Rhythm Changes A-Section (I - vi - ii - V)',
    numerals: Array.of('I', 'vi', 'ii', 'V'),
  },
  {
    id: 'andalusian-dominant',
    label: 'Andalusian Dominant (vi - V - IV - III7)',
    numerals: Array.of('vi', 'V', 'IV', 'III7'),
  },
  {
    id: 'mixolydian-rock',
    label: 'Mixolydian Rock Cadence (I - bVII - IV - I)',
    numerals: Array.of('I', 'bVII', 'IV', 'I'),
  },
  {
    id: 'minor-plagal',
    label: 'Minor Plagal / Chromatic Mediant (I - III - IV - iv)',
    numerals: Array.of('I', 'III', 'IV', 'iv'),
  },
  {
    id: 'minor-blues',
    label: 'Minor Blues Turnaround (vi7 - ii7 - vi7 - III7)',
    numerals: Array.of('vi7', 'ii7', 'vi7', 'III7'),
  },
);

export function KeysView(): ReactNode {
  const locale = useAppStore((s) => s.locale);
  const leftHanded = useAppStore((s) => s.leftHanded);
  const tuningId = useAppStore((s) => s.tuningId);
  const customStrings = useAppStore((s) => s.customStrings);
  const setProgressionInput = useAppStore((s) => s.setProgressionInput);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const activeStrings = useMemo(
    () => (tuningId === 'custom' ? customStrings : getStandardTunings()[tuningId]),
    [tuningId, customStrings],
  );

  const { t } = createTranslator(locale);
  const [tonic, setTonic] = useState('C');
  const [mode, setMode] = useState<'major' | 'minor'>('major');
  const [selectedCadenceId, setSelectedCadenceId] = useState<string>('pop');

  const keyDetails = useMemo(() => {
    if (mode === 'major') {
      const info = Key.majorKey(tonic);
      return {
        chords: info.chords,
        grades: info.grades,
        scale: info.scale,
        relative: `${info.minorRelative} ${t('keys_minor').toLowerCase()}`,
        alteration: info.alteration,
      };
    }
    const info = Key.minorKey(tonic);
    return {
      chords: info.natural.chords,
      grades: info.natural.grades,
      scale: info.natural.scale,
      relative: `${info.relativeMajor} ${t('keys_major').toLowerCase()}`,
      alteration: info.alteration,
    };
  }, [tonic, mode, t]);

  const activeCadence =
    DEGREE_CADENCES.find((c) => c.id === selectedCadenceId) ?? DEGREE_CADENCES.at(0);
  const generatedCadenceChords = activeCadence
    ? buildProgressionFromDegrees(tonic, activeCadence.numerals).join(' ')
    : '';
  return (
    <div className="space-y-5">
      <section className="p-4 rounded border border-border-subtle bg-bg-secondary grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-code text-sm font-bold text-accent-purple">{t('keys_title')}</h2>

            <div className="inline-flex rounded border border-border-subtle bg-bg-primary p-0.5 font-code text-xs">
              <button
                type="button"
                onClick={() => setMode('major')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'major' ? 'bg-accent-cyan text-bg-primary font-bold' : 'text-fg-muted'
                }`}
              >
                {t('keys_major')}
              </button>
              <button
                type="button"
                onClick={() => setMode('minor')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'minor' ? 'bg-accent-cyan text-bg-primary font-bold' : 'text-fg-muted'
                }`}
              >
                {t('keys_minor')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {KEY_TONICS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTonic(item)}
                className={`px-3 py-1 rounded border font-code text-xs cursor-pointer ${
                  tonic === item
                    ? 'bg-accent-purple text-bg-primary border-accent-purple font-bold'
                    : 'bg-bg-primary border-border-subtle text-fg-primary hover:border-accent-purple'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border-subtle font-code text-xs">
            <div className="p-2.5 rounded bg-bg-primary border border-border-subtle">
              <span className="text-fg-muted block mb-1">{t('keys_relative')}:</span>
              <strong className="text-accent-green">{keyDetails.relative}</strong>
            </div>
            <div className="p-2.5 rounded bg-bg-primary border border-border-subtle">
              <span className="text-fg-muted block mb-1">{t('keys_key_signature')}:</span>
              <strong className="text-accent-orange">
                {keyDetails.alteration === 0
                  ? '0'
                  : keyDetails.alteration > 0
                    ? `${keyDetails.alteration}♯`
                    : `${Math.abs(keyDetails.alteration)}♭`}
              </strong>
            </div>
            <div className="p-2.5 rounded bg-bg-primary border border-border-subtle">
              <span className="text-fg-muted block mb-1">{t('keys_scale_notes')}:</span>
              <strong className="text-accent-cyan">{keyDetails.scale.join(' · ')}</strong>
            </div>
          </div>

          {/* Выпадающее меню типовых прогрессий + кнопка "Перейти в анализатор" */}
          <div className="pt-2 border-t border-border-subtle space-y-2 font-code text-xs">
            <span className="text-fg-muted block">{t('keys_cadences_title')}:</span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={selectedCadenceId}
                onChange={(e) => setSelectedCadenceId(e.target.value)}
                className="min-w-0 flex-1 px-3 py-1.5 rounded border border-border-subtle bg-bg-primary text-fg-primary outline-none focus:border-accent-cyan cursor-pointer truncate"
              >
                {DEGREE_CADENCES.map((cad) => (
                  <option key={cad.id} value={cad.id} className="bg-bg-secondary text-fg-primary">
                    {cad.label} → {buildProgressionFromDegrees(tonic, cad.numerals).join(' ')}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setProgressionInput(generatedCadenceChords);
                  setActiveTab('analyzer');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-accent-green text-bg-primary font-bold hover:opacity-90 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>{t('keys_go_analyzer')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <CircleOfFifthsSvg
          selectedTonic={tonic}
          onSelectTonic={(nextTonic) => {
            setTonic(nextTonic);
            setMode('major');
          }}
        />
      </section>

      <section className="space-y-3">
        <h3 className="font-code text-xs font-bold text-accent-cyan">
          {t('keys_diatonic_chords')} ({tonic}{' '}
          {mode === 'major' ? t('keys_major') : t('keys_minor')})
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {keyDetails.chords.map((chordSymbol, idx) => {
            const voicing = generateChordVoicings(chordSymbol, activeStrings, 8).at(0);
            const grade = keyDetails.grades.at(idx) ?? '';
            const degreeTooltip =
              locale === 'ru'
                ? `${idx + 1}-я ступень (${grade}) тональности ${tonic} ${t('keys_major').toLowerCase()}`
                : `Degree ${idx + 1} (${grade}) of ${tonic} ${mode}`;

            return (
              <div
                key={`${chordSymbol}-${idx}`}
                className="p-2.5 rounded border border-border-subtle bg-bg-secondary flex flex-col items-center gap-2"
              >
                <div className="w-full flex items-center justify-between font-code text-xs">
                  <span
                    data-tip={degreeTooltip}
                    className="px-1.5 py-0.5 rounded bg-bg-tertiary text-accent-pink font-bold cursor-help"
                  >
                    {grade}
                  </span>
                  {voicing && (
                    <button
                      type="button"
                      onClick={() =>
                        void ukuleleSynth.playChordVoicing(
                          voicing.frets,
                          activeStrings,
                          'down',
                          0.025,
                        )
                      }
                      className="text-accent-green hover:opacity-80 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {voicing && (
                  <ChordDiagramSvg
                    symbol={chordSymbol}
                    voicing={voicing}
                    tuningStrings={activeStrings}
                    leftHanded={leftHanded}
                    compact
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
