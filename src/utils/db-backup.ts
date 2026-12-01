import { z } from 'zod';

const BackupSchema = z.object({
  app: z.literal('UkeChords'),
  exportedAt: z.number(),
  data: z.record(z.string(), z.unknown()),
});

/**
 * Формирует JSON-файл резервной копии из текущего состояния хранилища.
 */
export function exportWorkspaceJson(stateSnapshot: Record<string, unknown>): string {
  return JSON.stringify(
    {
      app: 'UkeChords',
      exportedAt: Date.now(),
      data: stateSnapshot,
    },
    null,
    2,
  );
}

/**
 * Проверяет корректность JSON-файла резервной копии перед восстановлением.
 */
export function parseWorkspaceBackupJson(rawJson: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const result = BackupSchema.safeParse(parsed);
    if (!result.success) {
      return null;
    }
    return result.data.data;
  } catch {
    return null;
  }
}
