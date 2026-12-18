export interface UkuleleTipItem {
  id: number;
  ru: string;
  en: string;
}

/**
 * Коллекция практических советов об укулеле и сценариев использования инструментов UkeChords.
 */
export const UKULELE_DAILY_TIPS: readonly UkuleleTipItem[] = Array.of(
  {
    id: 1,
    ru: 'Строй High-G (gCEA) называется «возвратным» (re-entrant): 4-я струна G звучит выше 3-й струны C. Именно это создаёт фирменное искрящееся, «колокольчиковое» звучание укулеле.',
    en: 'High-G tuning (gCEA) is re-entrant: the 4th string (G) is pitched higher than the 3rd string (C), creating the signature sparkling, chime-like ukulele tone.',
  },
  {
    id: 3,
    ru: 'Приём «Chuck» (перкуссионный щелчок): одновременно ударьте по струнам ногтями и мгновенно накройте их ребром ладони правой руки. Это заменяет малый барабан в ритме.',
    en: 'The Chuck technique: strum down with your fingers while immediately muting the strings with the fleshy edge of your palm to create a snare-drum backbeat.',
  },
  {
    id: 4,
    ru: 'Не сжимайте гриф слишком сильно левой рукой. Большой палец должен лишь мягко упираться в тыльную сторону грифа напротив среднего пальца — так аккорды с баррэ будут даваться без усталости.',
    en: 'Avoid squeezing the neck tightly. Rest your thumb gently behind the neck opposite your middle finger so barre chords ring cleanly without hand fatigue.',
  },
  {
    id: 6,
    ru: 'Постановка Low-G (замена 4-й струны на басовую с обмоткой) расширяет диапазон инструмента на кварту вниз и превращает укулеле в полноценный инструмент для фингерстайла и джаза.',
    en: 'Switching to a Low-G 4th string extends your range downward by a fourth, turning the ukulele into a versatile instrument for fingerstyle and chord-melody jazz.',
  },
  {
    id: 7,
    ru: 'При переходе между аккордами ищите «общий палец» (палец-якорь), который остаётся на том же ладу и струне. Например, при смене Am → F указательный палец просто добавляется на 1-й лад 2-й струны.',
    en: 'When changing chords, look for an anchor finger that stays in place. Moving from Am to F keeps your middle finger anchored while your index finger drops onto the 1st fret.',
  },
  {
    id: 8,
    ru: 'Натуральные флажолеты (Harmonics) на укулеле ярче всего звучат строго над металлическими порожками 12-го, 7-го и 5-го ладов. Коснитесь струны подушечкой пальца без прижатия и сразу уберите палец после щипка.',
    en: 'Natural harmonics ring clearest directly above the 12th, 7th, and 5th fret wires. Lightly touch the string without pressing down and lift immediately after plucking.',
  },
  {
    id: 9,
    ru: 'Само слово «ukulele» в переводе с гавайского означает «прыгающая блоха» — так местные жители прозвали инструмент в конце XIX века за невероятную скорость пальцев португальских музыкантов.',
    en: 'The Hawaiian word "ukulele" translates as "jumping flea", inspired by the rapid finger movements of Portuguese musicians who introduced the instrument to Hawaii in the 1880s.',
  },
  {
    id: 10,
    ru: 'Чтобы проверить мензуру (интонацию) укулеле, сравните открытую струну с нотой на 12-м ладу по тюнеру. Если на 12-м ладу нота стабильно высит или низит более чем на 10 центов, пора обновить комплект струн.',
    en: 'Check your ukulele intonation by comparing an open string to its 12th-fret note on the tuner. If the 12th fret is off by more than 10 cents, old worn strings are often the culprit.',
  },
  {
    id: 12,
    ru: 'Уменьшённый септаккорд (например, Cdim7 — 2323) симметричен: сдвигая эту же аппликатуру каждые 3 лада вверх по грифу, вы получаете тот же самый аккорд в другом обращении.',
    en: 'Diminished 7th chords (such as 2323) are symmetrical: sliding the exact same shape up or down in 3-fret steps produces the same chord in different inversions.',
  },
  {
    id: 13,
    ru: 'При игре с каподастром ставьте его как можно ближе к металлическому порожку нужного лада (но не на сам порожек) — это предотвратит дребезг струн и сохранит точный строй.',
    en: 'Place your capo as close as possible behind the target fret wire without sitting on top of it to prevent string buzz and sharp pitch.',
  },
  {
    id: 15,
    ru: 'Попробуйте играть знакомые аккорды в разных позициях по грифу (раздел «Аккорды» → «Формы аккордов»): сочетание открытых и высоких аппликатур при игре дуэтом делает аранжировку объёмной.',
    en: 'Try playing familiar chords higher up the neck using Chords → Chord Shapes: combining open voicings with high-neck inversions creates rich, layered duet arrangements.',
  },
  {
    id: 16,
    ru: 'Чтобы добавить в привычную песню более богатую, джазовую или лиричную окраску, разберите её аккорды в «Анализаторе» и попробуйте кликать по оранжевым тегам замен (maj7, add9, m7) под карточками. А если между двумя аккордами не хватает плавности — вставьте предложенный проходящий аккорд в один клик.',
    en: 'To give a familiar song a richer, jazzier, or more lyrical color, run its chords in the Analyzer and click the orange substitution tags (maj7, add9, m7) below the cards. If a transition feels abrupt, insert the suggested passing chord in one click.',
  },
  {
    id: 17,
    ru: 'Хотите сочинить соло или мелодию поверх аккордовой цепочки? В «Анализаторе» нажмите на любой бирюзовый тег гаммы под аккордом — откроется вкладка «Гаммы» с нужной тоникой и ладом. Включите там «Наложить аккорд», чтобы видеть опорные ноты в квадратных скобках [C], на которых лучше всего завершать музыкальные фразы.',
    en: 'Want to improvise a solo or write a melody over a chord progression? Click any cyan scale tag below a chord in the Analyzer to jump straight to the Scales tab in that key. Turn on "Chord Overlay" there to highlight stable chord tones in brackets [C] for resolving your phrases.',
  },
  {
    id: 18,
    ru: 'В разделе «Аккорды» обратите внимание на строку «В 1 сдвиг пальца» под сеткой типов аккордов: она показывает, в какие новые аккорды можно превратить текущую аппликатуру, сдвинув всего один палец на соседний лад. Это отличный приём для создания красивых переходов без перестановки всей руки.',
    en: 'In the Chords module, check the "1-finger neighbors" row: it reveals which new chords you can reach simply by moving a single finger by one fret. It is a great shortcut for smooth voice leading without lifting your whole hand.',
  },
  {
    id: 19,
    ru: 'Подобрали на грифе красиво звучащую постановку пальцев, но не знаете, как она называется? Откройте «Определитель» и отметьте зажатые лады. Инструмент покажет не только строгое название по учебнику, но и «Укулеле-варианты» — аккорды без тоники или квинты, которые в реальных песнях играются именно так.',
    en: 'Found a great-sounding finger shape on the neck but do not know its name? Open Chord Namer and mark the frets. It shows both strict theoretical matches and "Ukulele Community Voicings" where the root or 5th is omitted.',
  },
  {
    id: 20,
    ru: 'Разгоняйте скорость правой руки без потери чистоты звука в «Джем-лупере»: добавьте аккорды, выберите рисунок боя или перебора и включите «Автоускорение (+5 BPM)». Темп будет плавно расти каждые два круга, помогая незаметно преодолеть скоростной барьер.',
    en: 'Build right-hand speed cleanly in the Jam Looper: add your chords, pick a strumming or fingerpicking pattern, and enable "Speed Trainer (+5 BPM)". The tempo rises automatically every two loops so you can break through speed plateaus.',
  },
  {
    id: 21,
    ru: 'Нашли в интернете текст песни с аккордами над словами? Не нужно расставлять квадратные скобки вручную: вставьте текст в редактор раздела «Партитуры» и нажмите «Конвертация» → «Конвертировать текущую песню» — приложение само переведёт песню в формат ChordPro (.cho) и подберёт схемы аккордов.',
    en: 'Found lyrics with chords placed on the line above? No need to add brackets manually: paste the text into the Song Viewer editor and click Convert → Convert Current Song to turn it into a clean ChordPro (.cho) sheet with chord diagrams.',
  },
  {
    id: 22,
    ru: 'Если песня слишком высокая для голоса или неудобна по аккордам, в «Партитурах» используйте кнопки транспонирования (−1 / +1 полутон) или селектор «Каподастр». А при выступлении или репетиции включите полноэкранный режим, высокий контраст и автоскролл, чтобы не отрывать руки от инструмента.',
    en: 'If a song sits too high for your voice or has tricky chords, use the transpose buttons (−1 / +1 semitone) or the Capo selector in Song Viewer. During practice or performance, switch on Fullscreen, High Contrast, and Autoscroll for hands-free playing.',
  },
  {
    id: 23,
    ru: 'Чтобы легко ориентироваться в тональностях, откройте «Тональности»: выберите тонику на кварто-квинтовом круге, изучите диатонические аккорды и прослушайте типовые прогрессии кнопкой Play прямо на месте, а понравившуюся цепочку в один клик отправьте в «Анализатор».',
    en: 'To master keys effortlessly, open the Keys module: pick a tonic on the Circle of Fifths, inspect its diatonic chords, audition common progressions with the inline Play button, and send any progression straight to the Analyzer.',
  },
  {
    id: 24,
    ru: 'Уделяйте 5 минут в день «Тренажёру слуха» (режимы «Угадай ноту», «Интервалы и аккорды» и «Настройка на слух»). Регулярная короткая практика развивает музыкальный слух и позволяет со временем подбирать мелодии и аккорды любимых песен без подсказок — свой прогресс можно отслеживать на вкладке «Статистика».',
    en: 'Spend 5 minutes a day in the Ear Trainer (Guess the Note, Intervals & Chords, and Pitch Matching). Short daily sessions train your ear to pick out melodies and chords by ear, and you can track your accuracy curve in the Statistics tab.',
  },
  {
    id: 25,
    ru: 'Хотите снять партию из аудио- или видеозаписи? В разделе «Инструментарий» → «ИИ распознавание» выделите нужный фрагмент на звуковой волне (например, только вступление или припев) и запустите распознавание. После этого можно мгновенно менять настройки постобработки и автотранспонирование, сразу слушая результат в нотном превью.',
    en: 'Want to transcribe a riff from an audio or video file? Go to Toolkit → AI Recognition, trim the exact section on the waveform, and run recognition. Afterward, tweak post-processing and auto-transpose while previewing the score and synth playback instantly.',
  },
  {
    id: 26,
    ru: 'Делитесь своими подборками аккордов, прогрессиями и авторскими рисунками боя с друзьями через блок «Обмен настройками (TOML)» на главной странице. Достаточно отметить нужные пункты галочками и нажать «Скопировать» — собеседник сможет загрузить их у себя через кнопку «Вставить».',
    en: 'Share your favorite chords, progressions, and custom strumming patterns with friends via Preset Sharing (TOML) on the Dashboard. Check the items you want to export, click Copy, and your friend can import them in seconds using the Paste button.',
  },
);

const FALLBACK_TIP: UkuleleTipItem = {
  id: 1,
  ru: 'Строй High-G (gCEA) называется «возвратным» (re-entrant): 4-я струна G звучит выше 3-й струны C. Именно это создаёт фирменное искрящееся, «колокольчиковое» звучание укулеле.',
  en: 'High-G tuning (gCEA) is re-entrant: the 4th string (G) is pitched higher than the 3rd string (C), creating the signature sparkling, chime-like ukulele tone.',
};

/**
 * Детерминированный хеш календарного дня для выбора случайного совета, неизменного в течение суток.
 */
function computeDailyTipIndex(daySeed: number, total: number): number {
  let h = (daySeed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h % total;
}

function getTipIndexForUtcDay(utcDay: number, total: number): number {
  const rawIdx = computeDailyTipIndex(utcDay, total);
  if (total <= 1) return rawIdx;

  // Проверяем, не совпал ли итоговый индекс с фактическим индексом вчерашнего дня
  const prevRawIdx = computeDailyTipIndex(utcDay - 1, total);
  const prevTwoDaysRawIdx = computeDailyTipIndex(utcDay - 2, total);
  const actualYesterdayIdx =
    prevRawIdx === prevTwoDaysRawIdx ? (prevRawIdx + 1) % total : prevRawIdx;

  return rawIdx === actualYesterdayIdx ? (rawIdx + 1) % total : rawIdx;
}

/**
 * Возвращает случайный совет дня, который сохраняется весь текущий день и гарантированно не повторяется два дня подряд.
 */
export function getTipOfTheDay(now = new Date()): UkuleleTipItem {
  const total = UKULELE_DAILY_TIPS.length;
  if (total === 0) return FALLBACK_TIP;

  const utcDayNumber = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
  const idx = getTipIndexForUtcDay(utcDayNumber, total);

  return UKULELE_DAILY_TIPS.at(idx) ?? FALLBACK_TIP;
}
