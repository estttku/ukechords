import { AiTaskCancelledError, type AiTranscriptionController } from '../audio/ai-task-control';
import type { DetectedMidiNote } from '../audio/midi-encoder';
import type { AiWorkerInferRequest, AiWorkerResponse } from './ai-worker-types';

class AiWorkerClient {
  private worker: Worker | null = null;
  private workerUrl: string | null = null;

  private getOrCreateWorker(): Worker | null {
    if (this.worker) {
      return this.worker;
    }
    if (typeof window === 'undefined') {
      return null;
    }

    try {
      const inlineB64 =
        typeof __INLINE_AI_WORKER_B64__ !== 'undefined' ? __INLINE_AI_WORKER_B64__ : '';
      if (inlineB64.length > 0) {
        const binary = atob(inlineB64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob(Array.of(bytes), {
          type: 'application/javascript',
        });
        this.workerUrl = URL.createObjectURL(blob);
        this.worker = new Worker(this.workerUrl);
        return this.worker;
      }

      return null;
    } catch (err) {
      console.error('AI Worker initialization failed:', err);
      return null;
    }
  }

  /**
   * Мгновенно уничтожает фоновый поток при нажатии кнопки «Остановить» или закрытии страницы.
   */
  public terminateCurrentWorker(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.workerUrl) {
      URL.revokeObjectURL(this.workerUrl);
      this.workerUrl = null;
    }
  }

  /**
   * Выполняет инференс Basic Pitch в фоновом Web Worker без блокировки интерфейса.
   */
  public async inferInWorker(
    params: Omit<AiWorkerInferRequest, 'id'>,
    controller: AiTranscriptionController,
    onSubProgress: (pct: number) => void,
  ): Promise<DetectedMidiNote[] | null> {
    const worker = this.getOrCreateWorker();
    if (!worker) {
      return null;
    }

    const id = crypto.randomUUID();
    // Копируем буфер перед Transferable-передачей, чтобы исходный AudioBuffer остался целым для перкуссии
    const samplesCopy = new Float32Array(params.samples);

    return await new Promise<DetectedMidiNote[]>((resolve, reject) => {
      const abortPoll = window.setInterval(() => {
        if (controller.isCancelled()) {
          window.clearInterval(abortPoll);
          this.terminateCurrentWorker();
          reject(new AiTaskCancelledError());
        }
      }, 120);

      const cleanup = (): void => {
        window.clearInterval(abortPoll);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
      };

      const onMessage = (ev: MessageEvent<AiWorkerResponse>): void => {
        const data = ev.data;
        if (data.id !== id) return;

        if (data.type === 'PROGRESS') {
          onSubProgress(data.percent);
        } else if (data.type === 'RESULT') {
          cleanup();
          resolve(data.rawNotes);
        } else if (data.type === 'ERROR') {
          cleanup();
          reject(new Error(data.message));
        }
      };

      const onError = (err: ErrorEvent): void => {
        console.error('AI Worker runtime error:', err);
        cleanup();
        this.terminateCurrentWorker();
        reject(new Error(err.message || 'AI Worker crashed'));
      };

      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);

      const request: AiWorkerInferRequest = {
        ...params,
        id,
        samples: samplesCopy,
      };
      worker.postMessage(request, Array.of(samplesCopy.buffer));
    });
  }
}

export const aiWorkerClient = new AiWorkerClient();
