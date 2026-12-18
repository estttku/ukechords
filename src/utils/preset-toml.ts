import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { z } from 'zod';
import type { TuningId } from '../types/music';

const TUNING_VALUES: readonly [TuningId, ...TuningId[]] = [
  'high-g',
  'low-g',
  'baritone',
  'd-tuning',
  'custom',
];

const FOUR_STRINGS_TUPLE: [z.ZodString, z.ZodString, z.ZodString, z.ZodString] = [
  z.string(),
  z.string(),
  z.string(),
  z.string(),
];

export const TomlFavoriteProgressionSchema = z.object({
  title: z.string().min(1).max(80),
  progression: z.string().min(1).max(300),
  tuningId: z.enum(TUNING_VALUES),
  bpm: z.number().int().min(40).max(240),
});

/**
 * Zod-схема валидации пресета настроек, любимых аккордов и любимых прогрессий.
 */
const StringIndexSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const StrumStepSchema = z.enum([
  'down',
  'up',
  'chuck',
  'thump',
  'fan',
  'rasgueado',
  'roll',
  'mute',
  'rest',
]);

export const TomlCustomStrumSchema = z.object({
  name: z.string().min(1).max(60),
  steps: z.array(StrumStepSchema).min(1).max(16),
});

export const TomlCustomPickSchema = z.object({
  name: z.string().min(1).max(60),
  stringSequence: z
    .array(z.union([StringIndexSchema, z.array(StringIndexSchema).min(2).max(4), StrumStepSchema]))
    .min(1)
    .max(16),
});

export const TomlCustomDegreeProgSchema = z.object({
  name: z.string().min(1).max(80),
  numerals: z.array(z.string().min(1).max(16)).min(1).max(16),
  description: z.string().max(400).optional(),
  mode: z.enum(['major', 'minor']).optional(),
});

export const TomlCustomScaleSchema = z.object({
  name: z.string().min(1).max(80),
  intervals: z.array(z.string().min(1).max(12)).min(2).max(16),
  description: z.string().max(400).optional(),
});

export const UkePresetSchema = z.object({
  version: z.literal(1),
  title: z.string().min(1).max(80),
  tuningId: z.enum(TUNING_VALUES).optional(),
  customStrings: z.tuple(FOUR_STRINGS_TUPLE).readonly().optional(),
  bpm: z.number().int().min(40).max(240).optional(),
  favoriteChords: z.array(z.string().min(1).max(20)).optional(),
  favoriteProgressions: z.array(TomlFavoriteProgressionSchema).optional(),
  customStrums: z.array(TomlCustomStrumSchema).optional(),
  customPicks: z.array(TomlCustomPickSchema).optional(),
  customDegreeProgressions: z.array(TomlCustomDegreeProgSchema).optional(),
  customScales: z.array(TomlCustomScaleSchema).optional(),
});

export type UkePresetData = z.infer<typeof UkePresetSchema>;

/**
 * Сериализует выбранные пользователем настройки и коллекции в читаемый TOML-документ.
 */
export function serializePresetToToml(data: UkePresetData): string {
  const validated = UkePresetSchema.parse(data);
  const payload: Record<string, unknown> = {
    version: validated.version,
    title: validated.title,
  };
  if (validated.tuningId !== undefined) {
    payload.tuningId = validated.tuningId;
  }
  if (validated.customStrings !== undefined) {
    payload.customStrings = Array.from(validated.customStrings);
  }
  if (validated.bpm !== undefined) {
    payload.bpm = validated.bpm;
  }
  if (validated.favoriteChords !== undefined) {
    payload.favoriteChords = validated.favoriteChords;
  }
  if (validated.favoriteProgressions !== undefined) {
    payload.favoriteProgressions = validated.favoriteProgressions;
  }
  if (validated.customStrums !== undefined) {
    payload.customStrums = validated.customStrums;
  }
  if (validated.customPicks !== undefined) {
    payload.customPicks = validated.customPicks.map((p) => ({
      name: p.name,
      stringSequence: p.stringSequence.map((step) =>
        Array.isArray(step) ? Array.from(step) : step,
      ),
    }));
  }
  if (validated.customDegreeProgressions !== undefined) {
    payload.customDegreeProgressions = validated.customDegreeProgressions.map((cp) => {
      const entry: Record<string, unknown> = {
        name: cp.name,
        numerals: Array.from(cp.numerals),
      };
      if (cp.description && cp.description.trim().length > 0) {
        entry.description = cp.description.trim();
      }
      if (cp.mode !== undefined) {
        entry.mode = cp.mode;
      }
      return entry;
    });
  }
  if (validated.customScales !== undefined) {
    payload.customScales = validated.customScales.map((cs) => {
      const entry: Record<string, unknown> = {
        name: cs.name,
        intervals: Array.from(cs.intervals),
      };
      if (cs.description && cs.description.trim().length > 0) {
        entry.description = cs.description.trim();
      }
      return entry;
    });
  }
  return stringifyToml(payload);
}

/**
 * Парсит и валидирует TOML-строку пресета через Zod. Возвращает null при ошибке формата.
 */
export function parsePresetFromToml(rawToml: string): UkePresetData | null {
  try {
    const parsedUnknown: unknown = parseToml(rawToml);
    const result = UkePresetSchema.safeParse(parsedUnknown);
    if (!result.success) {
      return null;
    }
    return result.data;
  } catch {
    return null;
  }
}

/**
 * Возвращает список стандартных строев укулеле.
 */
export function getStandardTunings(): Record<
  Exclude<TuningId, 'custom'>,
  readonly [string, string, string, string]
> {
  return {
    'high-g': Array.of('G4', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ],
    'low-g': Array.of('G3', 'C4', 'E4', 'A4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ],
    baritone: Array.of('D3', 'G3', 'B3', 'E4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ],
    'd-tuning': Array.of('A4', 'D4', 'F#4', 'B4') as unknown as readonly [
      string,
      string,
      string,
      string,
    ],
  };
}
