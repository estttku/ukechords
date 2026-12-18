import { del, get, set } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

const memoryFallback = new Map<string, string>();

/**
 * Проверяет доступность браузерного API IndexedDB.
 */
function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

/**
 * Реализация StateStorage для Zustand на базе IndexedDB (idb-keyval) с резервным хранилищем в памяти.
 */
export const indexedDbStateStorage: StateStorage = {
  /**
   * Асинхронно читает сериализованное состояние из IndexedDB.
   */
  getItem: async (name: string): Promise<string | null> => {
    if (!hasIndexedDb()) {
      return memoryFallback.get(name) ?? null;
    }
    const value = await get<string>(name);
    return value ?? null;
  },

  /**
   * Асинхронно сохраняет состояние в IndexedDB.
   */
  setItem: async (name: string, value: string): Promise<void> => {
    if (!hasIndexedDb()) {
      memoryFallback.set(name, value);
      return;
    }
    await set(name, value);
  },

  /**
   * Удаляет запись из IndexedDB по ключу.
   */
  removeItem: async (name: string): Promise<void> => {
    if (!hasIndexedDb()) {
      memoryFallback.delete(name);
      return;
    }
    await del(name);
  },
};
