import type { ChangelogContent } from './index';

export default {
  ru: Array.of(
    'Пользовательские строи: добавлено создание, редактирование, удаление и импорт/экспорт пользовательских строёв через TOML (на странице «Обзор» в блоке «Обмен настройками TOML»).',
    'Разбор интервалов в разделе «Аккорды»: добавлены отдельные кнопки прослушивания интервалов и аккорда для фортепиано (полный аккорд) и укулеле (реальный аккорд по аппликатуре), а также подсветка клавиш фортепиано при нажатии на них. Кроме того, под аппликатурами теперь отображаются все пропущенные интервалы, а не только квинта.',
    'Формы баррэ: исправлен поиск позиций баррэ для всех тоник, добавлен выбор по опорной струне и синхронизация с грифом.',
    'Партитуры: теги теперь отсортированы в зависимости от того, насколько часто вы просматриваете песни с этими тегами — например, если вы часто смотрите джазовые песни, то тег «Джаз» будет самым первым.',
    'Тюнер: усилено шумоподавление с отсечкой порога на шкале MIC IN, клавиатура тюнера расширена до 3 октав (C3–B5).',
    'Генератор аппликатур: запрещено бесполезное дублирование нот (на 4 струнах укулеле) для аккордов из 4 и более ступеней — теперь используются все 4 уникальных звука. Введена строгая иерархия сохранения характерных ступеней (терции, септимы и старших надстроек 9, 11, 13): в режиме «Стандарт» первой опускается только квинта. Улучшена ранжирующая оценка аппликатур по высоте позиции на грифе и полноте интервального состава.',
    'Множество других мелких исправлений и корректировок.',
  ),
  en: Array.of(
    'Custom Tunings: added creation, editing, deletion, and TOML import/export for custom user tunings (on the "Dashboard" page in the "TOML Settings Exchange" block).',
    'Chord Interval Breakdown in Chords: added separate interval and chord playback buttons for piano (full chord) and ukulele (actual voicing), plus piano key highlighting when pressed. All omitted intervals are now displayed beneath voicings, not just the fifth.',
    'Barre Shapes: fixed barre position lookup across all roots, added anchor-string selection and fretboard synchronization.',
    'Song Viewer: tags are now sorted by how frequently you view songs with those tags — for example, if you often view jazz songs, the "Jazz" tag appears first.',
    'Tuner: strengthened noise suppression with a visual threshold marker on the MIC IN meter, and expanded the tuner keyboard to 3 octaves (C3–B5).',
    'Voicing Generator: prevented unnecessary note doubling across 4 ukulele strings for 4+ note chords so all 4 distinct chord tones are used. Enforced a strict hierarchy for preserving guide tones and upper extensions (3rd, 7th, 9th, 11th, 13th) so only the fifth is omitted first in Standard mode, and improved voicing scoring by fretboard position and harmonic completeness.',
    'Many other minor fixes and refinements.',
  ),
} satisfies ChangelogContent;
