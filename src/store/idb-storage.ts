import { del, get, set } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

/**
 * Реализация StateStorage для Zustand на базе IndexedDB (idb-keyval).
 */
export const indexedDbStateStorage: StateStorage = {
  /**
   * Асинхронно читает сериализованное состояние из IndexedDB.
   */
  getItem: async (name: string): Promise<string | null> => {
    const value = await get<string>(name);
    return value ?? null;
  },

  /**
   * Асинхронно сохраняет состояние в IndexedDB.
   */
  setItem: async (name: string, value: string): Promise<void> => {
    await set(name, value);
  },

  /**
   * Удаляет запись из IndexedDB по ключу.
   */
  removeItem: async (name: string): Promise<void> => {
    await del(name);
  },
};
