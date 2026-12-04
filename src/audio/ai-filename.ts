import { formatSecondsTag } from '../components/AudioTrimmerWave';

/**
 * Формирует читаемое имя выходного MIDI-файла с секундами обрезки и параметрами ползунков.
 */
export function buildTranscribedResultName(params: {
  sourceFileName: string;
  startSec: number;
  endSec: number;
  totalDurationSec: number;
  onsetThreshold: number;
  frameThreshold: number;
  minNoteDurationMs: number;
}): string {
  const baseName = params.sourceFileName.replace(/\.[^.]+$/, '') || 'transcribed';
  const isTrimmed =
    params.startSec > 0.05 || params.endSec < Math.max(0.1, params.totalDurationSec - 0.05);

  const trimTag = isTrimmed
    ? ` [${formatSecondsTag(params.startSec)}-${formatSecondsTag(params.endSec)}]`
    : '';

  const slidersTag = ` (${params.onsetThreshold.toFixed(2)}, ${params.frameThreshold.toFixed(2)}, ${params.minNoteDurationMs})`;
  return `${baseName}${trimTag}${slidersTag}`;
}
