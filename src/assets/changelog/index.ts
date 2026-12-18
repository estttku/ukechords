import pkg from '../../../package.json';
import { loadChangelogReleasesJsonMacro } from './loader.macro' with { type: 'macro' };

export interface ChangelogContent {
  ru: readonly string[];
  en: readonly string[];
}

export interface ChangelogRelease extends ChangelogContent {
  version: string;
}

/**
 * Текущая версия приложения из package.json.
 */
export const APP_VERSION: string = pkg.version;

/**
 * Список всех релизов от самого свежего к ранним (версия берётся из имени файла макросом Bun).
 */
export const ALL_CHANGELOG_RELEASES: readonly ChangelogRelease[] = JSON.parse(
  loadChangelogReleasesJsonMacro(),
) as ChangelogRelease[];

/**
 * Возвращает запись чэнджлога для текущей версии приложения.
 */
export function getCurrentReleaseChangelog(): ChangelogRelease {
  return (
    ALL_CHANGELOG_RELEASES.find((r) => r.version === APP_VERSION) ??
    ALL_CHANGELOG_RELEASES.at(0) ?? {
      version: APP_VERSION,
      ru: [],
      en: [],
    }
  );
}
