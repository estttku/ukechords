import { getNoteMidiCached, midiToFrequency } from '../theory/fretboard-math';

class UkuleleAudioSynth {
  private context: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private activeSources = new Set<AudioBufferSourceNode>();

  /**
   * Мгновенно останавливает все запланированные и звучащие ноты синтезатора.
   */
  public stopAllScheduled(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Игнорируем уже завершённые источники
      }
    }
    this.activeSources.clear();
  }

  /**
   * Лениво инициализирует и разблокирует AudioContext при первом взаимодействии пользователя.
   */
  public async ensureContext(): Promise<AudioContext> {
    if (!this.context) {
      this.context = new AudioContext();
    }
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
    return this.context;
  }

  /**
   * Генерирует AudioBuffer щипка нейлоновой струны по алгоритму Карплуса — Стронга.
   */
  private createPluckBuffer(ctx: AudioContext, frequency: number, durationSec = 1.6): AudioBuffer {
    const cacheKey = `${frequency.toFixed(2)}_${durationSec}`;
    const cached = this.bufferCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
    const output = buffer.getChannelData(0);

    const period = Math.max(2, Math.round(sampleRate / frequency));
    const ringBuffer = new Float32Array(period);

    // Начальное возбуждение струны сглаженным шумом (имитация мягкого щипка пальцем)
    let prevNoise = 0;
    for (let i = 0; i < period; i += 1) {
      const white = Math.random() * 2 - 1;
      const filtered = 0.55 * white + 0.45 * prevNoise;
      ringBuffer[i] = filtered;
      prevNoise = filtered;
    }

    // Коэффициент затухания нейлоновой струны укулеле
    const decay = 0.992;
    let ringIndex = 0;

    for (let i = 0; i < totalSamples; i += 1) {
      const nextIndex = (ringIndex + 1) % period;
      const currentSample = ringBuffer[ringIndex] ?? 0;
      const nextSample = ringBuffer[nextIndex] ?? 0;

      // Усредняющий фильтр нижних частот в петле обратной связи
      const averaged = decay * 0.5 * (currentSample + nextSample);
      ringBuffer[ringIndex] = averaged;
      output[i] = currentSample;
      ringIndex = nextIndex;
    }

    this.bufferCache.set(cacheKey, buffer);
    return buffer;
  }

  /**
   * Воспроизводит одиночную ноту по заданной частоте в указанное время AudioContext.
   */
  public async playFrequency(
    frequency: number,
    startTimeOffsetSec = 0,
    gainLevel = 0.35,
  ): Promise<void> {
    const ctx = await this.ensureContext();
    const buffer = this.createPluckBuffer(ctx, frequency);

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Лёгкий резонанс корпуса укулеле через BiquadFilter
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.value = 3200;

    const gainNode = ctx.createGain();
    const startTime = ctx.currentTime + startTimeOffsetSec;
    gainNode.gain.setValueAtTime(gainLevel, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 1.55);

    source.connect(bodyFilter);
    bodyFilter.connect(gainNode);
    gainNode.connect(ctx.destination);

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };

    source.start(startTime);
  }

  /**
   * Воспроизводит аккорд по аппликатуре с реалистичной задержкой боя вверх или вниз.
   */
  public async playChordVoicing(
    frets: readonly [number, number, number, number],
    tuningStrings: readonly [string, string, string, string],
    direction: 'down' | 'up' = 'down',
    strumDelaySec = 0.025,
  ): Promise<void> {
    await this.ensureContext();
    const indices = direction === 'down' ? Array.of(0, 1, 2, 3) : Array.of(3, 2, 1, 0);

    let step = 0;
    for (const stringIdx of indices) {
      const fret = frets[stringIdx] ?? -1;
      const openNote = tuningStrings[stringIdx] ?? 'C4';
      if (fret >= 0) {
        const midi = getNoteMidiCached(openNote) + fret;
        const freq = midiToFrequency(midi);
        await this.playFrequency(freq, step * strumDelaySec, 0.28);
        step += 1;
      }
    }
  }

  /**
   * Воспроизводит короткий щелчок метронома (акцентированный на сильную долю).
   */
  public async playMetronomeClick(accent: boolean, timeOffsetSec = 0): Promise<void> {
    const ctx = await this.ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const startTime = ctx.currentTime + timeOffsetSec;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1100 : 780, startTime);

    gain.gain.setValueAtTime(accent ? 0.25 : 0.14, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + 0.05);
  }

  /**
   * Воспроизводит перкуссионный щелчок (глушение струн ладонью / Chuck).
   */
  public async playChuck(timeOffsetSec = 0): Promise<void> {
    const ctx = await this.ensureContext();
    const length = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i += 1) {
      const env = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * env * env;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    const startTime = ctx.currentTime + timeOffsetSec;
    gain.gain.setValueAtTime(0.32, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.055);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(startTime);
  }

  /**
   * Воспроизводит компактный звонкий стук костяшкой по деревянной деке тенор-укулеле.
   */
  public async playBodyThump(timeOffsetSec = 0): Promise<void> {
    const ctx = await this.ensureContext();
    const startTime = ctx.currentTime + timeOffsetSec;

    // Резонанс компактного корпуса укулеле (430 Гц -> 215 Гц)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(430, startTime);
    bodyOsc.frequency.exponentialRampToValueAtTime(215, startTime + 0.045);

    bodyGain.gain.setValueAtTime(0.28, startTime);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.055);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(startTime);
    bodyOsc.stop(startTime + 0.06);

    // Высокий деревянный обертон деки (840 Гц -> 410 Гц)
    const woodOsc = ctx.createOscillator();
    const woodGain = ctx.createGain();
    woodOsc.type = 'sine';
    woodOsc.frequency.setValueAtTime(840, startTime);
    woodOsc.frequency.exponentialRampToValueAtTime(410, startTime + 0.03);

    woodGain.gain.setValueAtTime(0.24, startTime);
    woodGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.038);

    woodOsc.connect(woodGain);
    woodGain.connect(ctx.destination);
    woodOsc.start(startTime);
    woodOsc.stop(startTime + 0.042);

    // Сухой звонкий щелчок костяшки о тонкую деку (2100 Гц)
    const clickLen = Math.floor(ctx.sampleRate * 0.012);
    const clickBuf = ctx.createBuffer(1, clickLen, ctx.sampleRate);
    const clickData = clickBuf.getChannelData(0);
    for (let i = 0; i < clickLen; i += 1) {
      const env = 1 - i / clickLen;
      clickData[i] = (Math.random() * 2 - 1) * env * env;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = clickBuf;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 2100;
    bandpass.Q.value = 2.2;

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.32, startTime);
    clickGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.012);

    noiseSrc.connect(bandpass);
    bandpass.connect(clickGain);
    clickGain.connect(ctx.destination);
    noiseSrc.start(startTime);
  }

  /**
   * Воспроизводит быстрый гавайский веерный триольный удар (Hawaiian Triple Strum: вниз-вниз-вверх).
   */
  public async playFanStroke(
    frets: readonly [number, number, number, number],
    tuningStrings: readonly [string, string, string, string],
  ): Promise<void> {
    await this.ensureContext();
    await this.playChordVoicing(frets, tuningStrings, 'down', 0.008);
    window.setTimeout(() => {
      void this.playChordVoicing(frets, tuningStrings, 'down', 0.008);
    }, 38);
    window.setTimeout(() => {
      void this.playChordVoicing(frets, tuningStrings, 'up', 0.008);
    }, 76);
  }

  /**
   * Воспроизводит короткий сухой шорох ногтя по нейлоновым струнам (для реалистичного расгеадо).
   */
  private playNailBrushNoise(ctx: AudioContext, startTime: number, gainPeak: number): void {
    const len = Math.floor(ctx.sampleRate * 0.032);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      const env = Math.sin((Math.PI * i) / len);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600 + (Math.random() - 0.5) * 400;
    filter.Q.value = 2.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.03);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }

  /**
   * Воспроизводит размеренный испанский расгеадо (4 последовательных удара пальцами с шорохом ногтей по струнам).
   */
  public async playFlamencoRasgueado(
    frets: readonly [number, number, number, number],
    tuningStrings: readonly [string, string, string, string],
  ): Promise<void> {
    const ctx = await this.ensureContext();
    const fingerTimings = Array.of(
      { delayMs: 0, strumSec: 0.018, nailGain: 0.14 },
      { delayMs: 72, strumSec: 0.019, nailGain: 0.17 },
      { delayMs: 144, strumSec: 0.02, nailGain: 0.19 },
      { delayMs: 218, strumSec: 0.022, nailGain: 0.22 },
    );

    for (const step of fingerTimings) {
      if (step.delayMs === 0) {
        this.playNailBrushNoise(ctx, ctx.currentTime, step.nailGain);
        void this.playChordVoicing(frets, tuningStrings, 'down', step.strumSec);
      } else {
        window.setTimeout(() => {
          this.playNailBrushNoise(ctx, ctx.currentTime, step.nailGain);
          void this.playChordVoicing(frets, tuningStrings, 'down', step.strumSec);
        }, step.delayMs);
      }
    }
  }

  /**
   * Воспроизводит медленный арпеджированный перекат большого пальца по всем струнам (Harp / Slow Roll).
   */
  public async playRollStrum(
    frets: readonly [number, number, number, number],
    tuningStrings: readonly [string, string, string, string],
  ): Promise<void> {
    await this.ensureContext();
    await this.playChordVoicing(frets, tuningStrings, 'down', 0.062);
  }

  /**
   * Воспроизводит короткий сухой чёс по приглушённым левой рукой струнам (Dead-Note Rake).
   */
  public async playLeftHandMute(timeOffsetSec = 0): Promise<void> {
    const ctx = await this.ensureContext();
    const startTime = ctx.currentTime + timeOffsetSec;

    // 4 быстрых глухих щипка-щелчка по приглушённым нейлоновым струнам
    for (let s = 0; s < 4; s += 1) {
      const t = startTime + s * 0.011;
      const len = Math.floor(ctx.sampleRate * 0.028);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        const env = 1 - i / len;
        data[i] = (Math.random() * 2 - 1) * env * env * env;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 920 + s * 160;
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.026);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    }
  }

  /**
   * Одновременно защипывает несколько выбранных струн (Pinch / полифонический щипок).
   */
  public async playPluckedStrings(
    stringIndices: readonly number[],
    frets: readonly [number, number, number, number],
    tuningStrings: readonly [string, string, string, string],
  ): Promise<void> {
    await this.ensureContext();
    for (const strIdx of stringIndices) {
      const fret = frets[strIdx] ?? -1;
      const openNote = tuningStrings[strIdx] ?? 'C4';
      if (fret >= 0) {
        const midi = getNoteMidiCached(openNote) + fret;
        void this.playFrequency(midiToFrequency(midi), 0, 0.28);
      }
    }
  }
}

export const ukuleleSynth = new UkuleleAudioSynth();
