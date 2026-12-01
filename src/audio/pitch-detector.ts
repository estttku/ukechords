import { Note } from '@tonaljs/tonal';

export interface PitchDetectionResult {
  frequency: number;
  noteName: string;
  centsOff: number;
  clarity: number;
}

/**
 * Вычисляет основную частоту сигнала из временного буфера аудио по методу McLeod Pitch Method.
 */
export function detectPitchMPM(
  buffer: Float32Array,
  sampleRate: number,
): PitchDetectionResult | null {
  const size = buffer.length;
  let rms = 0;
  for (let i = 0; i < size; i += 1) {
    const val = buffer[i] ?? 0;
    rms += val * val;
  }
  rms = Math.sqrt(rms / size);

  // Отсекаем тишину и фоновый шум ниже порога чувствительности
  if (rms < 0.012) {
    return null;
  }

  const maxLag = Math.floor(size / 2);
  const nsdf = new Float32Array(maxLag);

  // Нормализованная функция квадратичной разности (NSDF)
  for (let tau = 0; tau < maxLag; tau += 1) {
    let acf = 0;
    let divisorM = 0;
    for (let i = 0; i < maxLag; i += 1) {
      const x1 = buffer[i] ?? 0;
      const x2 = buffer[i + tau] ?? 0;
      acf += x1 * x2;
      divisorM += x1 * x1 + x2 * x2;
    }
    nsdf[tau] = divisorM > 0 ? (2 * acf) / divisorM : 0;
  }

  // Поиск ключевых максимумов после первого пересечения нуля
  let passedZero = false;
  let maxVal = 0;
  const keyMaxima: Array<{ tau: number; val: number }> = [];
  let currentPeakTau = -1;
  let currentPeakVal = -1;

  for (let tau = 1; tau < maxLag - 1; tau += 1) {
    const curr = nsdf[tau] ?? 0;
    if (!passedZero) {
      if (curr <= 0) {
        passedZero = true;
      }
      continue;
    }

    if (curr > 0) {
      if (curr > currentPeakVal) {
        currentPeakVal = curr;
        currentPeakTau = tau;
      }
    } else if (currentPeakTau > 0) {
      keyMaxima.push({ tau: currentPeakTau, val: currentPeakVal });
      if (currentPeakVal > maxVal) {
        maxVal = currentPeakVal;
      }
      currentPeakTau = -1;
      currentPeakVal = -1;
    }
  }

  if (keyMaxima.length === 0 || maxVal < 0.75) {
    return null;
  }

  // Выбираем первый пик, превышающий порог 0.9 от глобального максимума (исключает октавные ошибки)
  const threshold = maxVal * 0.9;
  const chosenPeak = keyMaxima.find((p) => p.val >= threshold);
  if (!chosenPeak) {
    return null;
  }

  // Параболическая интерполяция для суб-сэмпловой точности частоты
  const t = chosenPeak.tau;
  const yMinus = nsdf[t - 1] ?? chosenPeak.val;
  const yCenter = chosenPeak.val;
  const yPlus = nsdf[t + 1] ?? chosenPeak.val;
  const denom = 2 * (2 * yCenter - yMinus - yPlus);
  const delta = denom !== 0 ? (yPlus - yMinus) / denom : 0;
  const refinedTau = t + delta;

  const frequency = sampleRate / refinedTau;
  // Рабочий диапазон частот укулеле (от баритона D3 ~ 146 Гц до высоких ладов ~ 1100 Гц)
  if (frequency < 110 || frequency > 1200) {
    return null;
  }

  const exactMidi = 69 + 12 * Math.log2(frequency / 440);
  const nearestMidi = Math.round(exactMidi);
  const centsOff = Math.round((exactMidi - nearestMidi) * 100);
  const noteName = Note.fromMidiSharps(nearestMidi);

  return {
    frequency,
    noteName,
    centsOff,
    clarity: maxVal,
  };
}
