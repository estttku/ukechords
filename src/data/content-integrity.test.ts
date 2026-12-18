import { describe, expect, test } from 'bun:test';
import {
  ALL_CHANGELOG_RELEASES,
  APP_VERSION,
  getCurrentReleaseChangelog,
} from '../assets/changelog';
import { getTipOfTheDay, UKULELE_DAILY_TIPS } from './uke-tips';

const INSTRUMENT_HASH_PREFIX = 'ukulele-';

describe(`[${INSTRUMENT_HASH_PREFIX}content] Советы дня и журнал изменений (Changelog)`, () => {
  test('Все советы дня имеют уникальные ID, непустые тексты RU/EN и не повторяются два дня подряд', () => {
    expect(UKULELE_DAILY_TIPS.length).toBeGreaterThanOrEqual(20);
    const seenIds = new Set<number>();

    for (const tip of UKULELE_DAILY_TIPS) {
      expect(seenIds.has(tip.id)).toBe(false);
      seenIds.add(tip.id);
      expect(tip.ru.trim().length).toBeGreaterThan(20);
      expect(tip.en.trim().length).toBeGreaterThan(20);
    }

    // Проверка на 60 последовательных календарных днях
    let prevTipId = -1;
    for (let dayOffset = 0; dayOffset < 60; dayOffset += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + dayOffset));
      const sameDayLater = new Date(Date.UTC(2026, 0, 1 + dayOffset, 18, 30));

      const tipMorning = getTipOfTheDay(date);
      const tipEvening = getTipOfTheDay(sameDayLater);

      // В течение одних суток совет неизменен
      expect(tipMorning.id).toBe(tipEvening.id);
      // Соседние дни никогда не показывают один и тот же совет
      expect(tipMorning.id).not.toBe(prevTipId);
      prevTipId = tipMorning.id;
    }
  });

  test('Журнал изменений содержит текущую версию APP_VERSION с переводами RU/EN', () => {
    expect(ALL_CHANGELOG_RELEASES.length).toBeGreaterThanOrEqual(1);
    const current = getCurrentReleaseChangelog();
    expect(current.version).toBe(APP_VERSION);
    expect(current.ru.length).toBeGreaterThan(0);
    expect(current.en.length).toBe(current.ru.length);
  });
});
