import type { ChangelogContent } from './index';

export default {
  ru: Array.of(
    'В «Аккордах» добавлены пауэр-аккорды (5), список всех доступных на укулеле типов аккордов с поиском и навигацией стрелками, режимы аппликатур («Стандарт», «Без квинты», «Без основного тона», «С глушением», «Все»), а также обновлена «Таблица» (разделы «Базовый минимум», «Основные» на все 12 ступеней, «Простые аппликатуры», «Укулеле» и «Все», переключение вариаций < 1/12 >, печать таблицы выбранных пользователем аппликатур с указанием строя, интерактивная шкала полутонов и интервалов с учётом обращений и меток [нет осн.т.], [нет квинты], [обращение]).',
    'В «Формах аккордов» и «Формах баррэ» добавлен подбор всех позиций выбранного аккорда на грифе; исправлены базовые формы и нумерация ладов для высоких позиций.',
    'В «Гаммах» добавлены более 100 гамм и ладов с поиском и управлением стрелками, создание пользовательских гамм по интервалам или полутонам с подсказками и экспортом/импортом в TOML, последовательное проигрывание по всем боксам грифа (0–15) вверх и вниз с подсветкой дубликатов ноты внутри бокса, наглядная зелёная обводка при наложении аккорда, метроном, регуляция скорости, повтор по кругу и чередование вверх/вниз без дублирования крайних нот.',
    'В раздел «Тональности» добавлены 100 популярных прогрессий из известных песен с поиском, описаниями и фильтрацией по ладу (Мажор / Минор), кнопка быстрого прослушивания и создание своих прогрессий с экспортом/импортом в TOML.',
    'Улучшен кварто-квинтовый круг: добавлены тематические подсказки с общими нотами относительно тоники, цветовое выделение активной и параллельной тональностей, а также подсветка аккордов выбранной прогрессии.',
    'В «Анализаторе» значительно повышена точность определения тональности, добавлены разметка побочных доминант V7/x [SD], поддержка сложных аккордов, кнопки добавления главных и побочных аккордов по функциональным группам (T / S / D) с интерактивным кварто-квинтовым кругом справа, шкала ступеней гаммы и мгновенное прослушивание цепочки.',
    'На схемах аккордов основной тон выделяется цветом, номер лада пишется компактно без «fr», крестик глушения (×) приведён к размеру кружка открытой струны, а при чёрно-белой печати A4 схемы стали плотнее и контрастнее.',
    'В «Аккордах», «Гаммах», «Тональностях» и «Анализаторе» добавлены сворачиваемые памятки по практическому применению инструментов.',
    'В «Партитурах» добавлены режим «Вечеринка» (скрывающий редактор и лишние кнопки), табличная тактовая сетка с нумерацией куплетов и подсветкой строк через одну (включая печать A4), применение транспонирования к тексту песни в один клик, система тегов с фильтром «Все песни», настройки метаданных песни по шестерёнке ({title}, {key}, {tags}), экспорт и импорт ZIP с сохранением вложенной структуры папок в виде тегов, кнопка A/a и запоминание последней открытой песни.',
    'Расширен JSON-бэкап настройками чтения, интерфейса, метронома, тюнера и статистики, улучшена прокрутка модальных окон и добавлена навигация по истории браузера (#ukulele-).',
    'Добавлен блок «Совет дня» на главную страницу и памятка об актуальности версии при автономном локальном запуске HTML-файла.',
  ),
  en: Array.of(
    'Added power chords (5), a searchable keyboard-navigable dropdown of all playable ukulele chord types, voicing modes ("Standard", "No 5th", "Rootless", "Muted", "All"), and an upgraded "Table" ("Basic Minimum", full 12-root "Core Chords", "Easy Voicings", "Ukulele", and "All", < 1/12 > voicing switcher, A4 print sheet preserving user-selected voicings and tuning header, and interactive semitone interval strip with [no root], [no 5th], [inversion] badges).',
    'Added fretboard position lookup for any chosen chord in both "Chord Shapes" and "Barre Shapes", and fixed base shapes and fret numbering for high-position voicings.',
    'Added 100+ searchable scales and modes in Scales, custom user scales by intervals or semitones with tooltips and TOML export/import, sequential playback across all fretboard boxes (0–15) up and down with in-box duplicate note highlighting, green chord-overlay rings, metronome, playback speed control, looping, and alternating up/down playback without repeating turnaround notes.',
    'Added 100 searchable popular progressions from well-known songs with descriptions and Major/Minor mode filtering, quick playback, and custom progressions with TOML export/import in Keys.',
    'Improved the Circle of Fifths with themed tooltips showing shared notes with the tonic, color highlighting for active and relative keys, and circle highlighting for the selected progression.',
    'Significantly improved key detection accuracy in Analyzer and added secondary dominant V7/x [SD] labels, support for complex chords, primary and secondary chord buttons by functional groups (T / S / D) with an interactive Circle of Fifths alongside, a scale degree bar, and instant progression playback.',
    'Highlighted chord root notes on diagrams, simplified fret numbers without "fr", matched muted string (×) size to open-string circles, and tightened black-and-white A4 print layouts.',
    'Added collapsible practical guides in Chords, Scales, Keys, and Analyzer.',
    'Added "Party" performance mode in Song Viewer, tabular bar grid with verse numbering and alternating line highlights (preserved in A4 print), one-click permanent apply for transpose, song tags with an "All Songs" filter, gear-menu song metadata settings ({title}, {key}, {tags}), folder-aware ZIP export/import mapping nested directories to tags, A/a uppercase toggle, and persistence of the last active song.',
    'Expanded JSON backups with reading, UI, metronome, tuner, and trainer stats settings, improved modal scrolling, and added browser Back/Forward navigation (#ukulele-).',
    'Added Tip of the Day card on the Dashboard and a version check note for standalone offline HTML usage.',
  ),
} satisfies ChangelogContent;
