import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';
import type { ChordVoicing, PickStep } from '../types/music';
import { FINGERPICKING_PATTERNS } from './fingerpicking-patterns';
import { resolveStrumSteps, type StrumDirection, type StrumStep } from './strum-patterns';
import { ukuleleSynth } from './ukulele-synth';

export type { StrumDirection, StrumStep };

export interface JamBarItem {
  id: string;
  symbol: string;
  roman: string;
  voicing: ChordVoicing | null;
}

export interface SchedulerTickState {
  barIndex: number;
  subBeatIndex: number;
  isLookAheadNextBar: boolean;
}

export class JamRhythmEngine {
  private timerId: number | null = null;
  private isPlaying = false;
  private isPaused = false;
  private currentBar = 0;
  private currentSubBeat = 0;
  private liveMetronomeEnabled = true;

  // Активные настройки боя/перебора и отложенные (вступят со следующего такта)
  private activePlayMode: 'strum' | 'pick' = 'strum';
  private pendingPlayMode: 'strum' | 'pick' = 'strum';
  private activePatternId = 'island';
  private pendingPatternId = 'island';
  private activeCustomSteps: readonly StrumDirection[] = [];
  private pendingCustomSteps: readonly StrumDirection[] = [];
  private activeCustomPickSeq: readonly PickStep[] = [];
  private pendingCustomPickSeq: readonly PickStep[] = [];

  /**
   * Моментально переключает звук метронома во время воспроизведения без сбоя ритма.
   */
  public setMetronomeEnabled(enabled: boolean): void {
    this.liveMetronomeEnabled = enabled;
  }

  /**
   * Запланирует смену режима (бой/перебор) и паттерна начиная со следующего такта.
   */
  public queuePatternUpdate(params: {
    playMode: 'strum' | 'pick';
    patternId: string;
    customSteps?: readonly StrumDirection[];
    customPickSeq?: readonly PickStep[];
  }): void {
    this.pendingPlayMode = params.playMode;
    this.pendingPatternId = params.patternId;
    this.pendingCustomSteps = params.customSteps ?? [];
    this.pendingCustomPickSeq = params.customPickSeq ?? [];
  }

  /**
   * Запускает зацикленное воспроизведение тактов с поддержкой живого обновления рисунка.
   */
  public async start(params: {
    bars: JamBarItem[];
    bpm: number;
    playMode: 'strum' | 'pick';
    patternId: string;
    customSteps?: readonly StrumDirection[];
    customPickSeq?: readonly PickStep[];
    tuningStrings: readonly [string, string, string, string];
    metronomeEnabled: boolean;
    onTick: (state: SchedulerTickState) => void;
  }): Promise<void> {
    this.stop();
    if (params.bars.length === 0) {
      return;
    }

    await ukuleleSynth.ensureContext();
    this.isPlaying = true;
    this.currentBar = 0;
    this.currentSubBeat = 0;
    this.liveMetronomeEnabled = params.metronomeEnabled;

    this.activePlayMode = params.playMode;
    this.pendingPlayMode = params.playMode;
    this.activePatternId = params.patternId;
    this.pendingPatternId = params.patternId;
    this.activeCustomSteps = params.customSteps ?? [];
    this.pendingCustomSteps = params.customSteps ?? [];
    this.activeCustomPickSeq = params.customPickSeq ?? [];
    this.pendingCustomPickSeq = params.customPickSeq ?? [];

    const eighthIntervalMs = (60 / params.bpm / 2) * 1000;

    const executeStep = () => {
      if (!this.isPlaying || this.isPaused) return;

      // Применяем новый рисунок боя ровно на границе нового такта (subBeat === 0)
      if (this.currentSubBeat === 0) {
        this.activePlayMode = this.pendingPlayMode;
        this.activePatternId = this.pendingPatternId;
        this.activeCustomSteps = this.pendingCustomSteps;
        this.activeCustomPickSeq = this.pendingCustomPickSeq;
      }

      const bar = params.bars[this.currentBar % params.bars.length];

      if (this.liveMetronomeEnabled && this.currentSubBeat % 2 === 0) {
        void ukuleleSynth.playMetronomeClick(this.currentSubBeat === 0, 0);
      }

      let totalSubBeats = 8;

      if (this.activePlayMode === 'pick') {
        const pickPat =
          FINGERPICKING_PATTERNS.find((p) => p.id === this.activePatternId) ??
          FINGERPICKING_PATTERNS.at(0);
        const seq =
          this.activeCustomPickSeq.length > 0
            ? this.activeCustomPickSeq
            : (pickPat?.stringSequence ?? Array.of(0, 1, 2, 3, 0, 1, 2, 3));
        totalSubBeats = seq.length;

        const pickStep = seq[this.currentSubBeat % totalSubBeats] ?? 0;
        if (pickStep === 'chuck') {
          void ukuleleSynth.playChuck(0);
        } else if (pickStep === 'thump') {
          void ukuleleSynth.playBodyThump(0);
        } else if (pickStep === 'mute') {
          void ukuleleSynth.playLeftHandMute(0);
        } else if (pickStep === 'fan' && bar?.voicing) {
          void ukuleleSynth.playFanStroke(bar.voicing.frets, params.tuningStrings);
        } else if (pickStep === 'rasgueado' && bar?.voicing) {
          void ukuleleSynth.playFlamencoRasgueado(bar.voicing.frets, params.tuningStrings);
        } else if (pickStep === 'roll' && bar?.voicing) {
          void ukuleleSynth.playRollStrum(bar.voicing.frets, params.tuningStrings);
        } else if (pickStep === 'down' || pickStep === 'up') {
          if (bar?.voicing) {
            void ukuleleSynth.playChordVoicing(
              bar.voicing.frets,
              params.tuningStrings,
              pickStep,
              0.018,
            );
          }
        } else if (Array.isArray(pickStep) && bar?.voicing) {
          void ukuleleSynth.playPluckedStrings(pickStep, bar.voicing.frets, params.tuningStrings);
        } else if (typeof pickStep === 'number' && bar?.voicing) {
          const fret = bar.voicing.frets[pickStep] ?? -1;
          const openNote = params.tuningStrings[pickStep] ?? 'C4';
          if (fret >= 0) {
            const midi = getNoteMidiCached(openNote) + fret;
            void ukuleleSynth.playFrequency(midiToFrequency(midi), 0, 0.3);
          }
        }
      } else {
        const steps =
          this.activeCustomSteps.length > 0
            ? resolveStrumSteps('custom', this.activeCustomSteps)
            : resolveStrumSteps(this.activePatternId);
        totalSubBeats = Math.max(1, steps.length);
        const step = steps[this.currentSubBeat % totalSubBeats];

        if (step) {
          if (step.direction === 'chuck') {
            void ukuleleSynth.playChuck(0);
          } else if (step.direction === 'thump') {
            void ukuleleSynth.playBodyThump(0);
          } else if (step.direction === 'mute') {
            void ukuleleSynth.playLeftHandMute(0);
          } else if (bar?.voicing && step.direction === 'fan') {
            void ukuleleSynth.playFanStroke(bar.voicing.frets, params.tuningStrings);
          } else if (bar?.voicing && step.direction === 'rasgueado') {
            void ukuleleSynth.playFlamencoRasgueado(bar.voicing.frets, params.tuningStrings);
          } else if (bar?.voicing && step.direction === 'roll') {
            void ukuleleSynth.playRollStrum(bar.voicing.frets, params.tuningStrings);
          } else if (bar?.voicing && (step.direction === 'down' || step.direction === 'up')) {
            void ukuleleSynth.playChordVoicing(
              bar.voicing.frets,
              params.tuningStrings,
              step.direction,
              step.accent ? 0.022 : 0.016,
            );
          }
        }
      }

      const isLookAhead = this.currentSubBeat >= totalSubBeats - 2;
      params.onTick({
        barIndex: this.currentBar % params.bars.length,
        subBeatIndex: this.currentSubBeat,
        isLookAheadNextBar: isLookAhead,
      });

      this.currentSubBeat += 1;
      if (this.currentSubBeat >= totalSubBeats) {
        this.currentSubBeat = 0;
        this.currentBar = (this.currentBar + 1) % params.bars.length;
      }
    };

    executeStep();
    this.timerId = window.setInterval(executeStep, eighthIntervalMs);
  }

  /**
   * Ставит воспроизведение на паузу без сброса позиции такта.
   */
  public pause(): void {
    if (this.isPlaying) {
      this.isPaused = true;
    }
  }

  /**
   * Возобновляет воспроизведение с места паузы.
   */
  public resume(): void {
    if (this.isPlaying) {
      this.isPaused = false;
    }
  }

  /**
   * Останавливает воспроизведение лупера и очищает таймер.
   */
  public stop(): void {
    this.isPlaying = false;
    this.isPaused = false;
    this.currentBar = 0;
    this.currentSubBeat = 0;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}

export const jamRhythmEngine = new JamRhythmEngine();
