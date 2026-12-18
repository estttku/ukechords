import { generateChordVoicings, type VoicingSearchOptions } from '../theory/chord-generator';
import { analyzeChordProgression } from '../theory/progression-analyzer';
import type { ChordVoicing, ProgressionAnalysisResult } from '../types/music';
import type { TheoryWorkerRequest, TheoryWorkerResponse } from './theory.worker';

type PendingResolver = (data: unknown) => void;

class TheoryWorkerClient {
  private worker: Worker | null = null;
  private pending = new Map<string, PendingResolver>();

  /**
   * Инициализирует фоновый поток из встроенной строки кода __INLINE_WORKER_CODE__.
   */
  private ensureWorker(): Worker | null {
    if (this.worker) {
      return this.worker;
    }
    if (typeof window === 'undefined' || typeof __INLINE_WORKER_CODE__ === 'undefined') {
      return null;
    }

    try {
      const blob = new Blob(Array.of(__INLINE_WORKER_CODE__), {
        type: 'application/javascript',
      });
      const blobUrl = URL.createObjectURL(blob);
      const instance = new Worker(blobUrl);

      instance.onmessage = (event: MessageEvent<TheoryWorkerResponse>) => {
        const resolver = this.pending.get(event.data.id);
        if (resolver) {
          this.pending.delete(event.data.id);
          resolver(event.data.result);
        }
      };

      this.worker = instance;
      return instance;
    } catch {
      return null;
    }
  }

  /**
   * Асинхронно анализирует прогрессию аккордов в Web Worker (с фолбэком в основной поток).
   */
  public async analyzeProgressionAsync(
    rawInput: string,
    tuningStrings: readonly [string, string, string, string],
  ): Promise<ProgressionAnalysisResult> {
    const worker = this.ensureWorker();
    if (!worker) {
      return analyzeChordProgression(rawInput, tuningStrings);
    }

    const id = crypto.randomUUID();
    const request: TheoryWorkerRequest = {
      id,
      type: 'ANALYZE_PROGRESSION',
      payload: { rawInput, tuningStrings },
    };

    return await new Promise<ProgressionAnalysisResult>((resolve) => {
      this.pending.set(id, (res) => resolve(res as ProgressionAnalysisResult));
      worker.postMessage(request);
    });
  }

  /**
   * Асинхронно генерирует аппликатуры аккорда в Web Worker.
   */
  public async generateVoicingsAsync(
    chordSymbol: string,
    tuningStrings: readonly [string, string, string, string],
    options?: VoicingSearchOptions,
  ): Promise<ChordVoicing[]> {
    const worker = this.ensureWorker();
    if (!worker) {
      return generateChordVoicings(chordSymbol, tuningStrings, 12, options);
    }

    const id = crypto.randomUUID();
    const request: TheoryWorkerRequest = {
      id,
      type: 'GENERATE_VOICINGS',
      payload: { chordSymbol, tuningStrings, options },
    };

    return await new Promise<ChordVoicing[]>((resolve) => {
      this.pending.set(id, (res) => resolve(res as ChordVoicing[]));
      worker.postMessage(request);
    });
  }
}

export const theoryWorkerClient = new TheoryWorkerClient();
