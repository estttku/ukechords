/**
 * Достоверные описания характера и применения существующих гамм и ладов для всплывающих подсказок.
 */
const SCALE_DESCRIPTIONS_RU: Record<string, string> = {
  major:
    'Мажор (Ионийский лад): светлое, радостное, устойчивое звучание. Основа классической, поп-, фолк- и детской музыки.',
  ionian: 'Ионийский лад (натуральный мажор): ясное, открытое и гармонически завершённое звучание.',
  minor:
    'Натуральный минор (Эолийский лад): лиричное, грустное, задумчивое настроение. Самый частый лад в балладах, поп- и рок-музыке.',
  aeolian:
    'Эолийский лад (натуральный минор): мягкое, меланхоличное минорное звучание без повышенной 7-й ступени.',
  'harmonic minor':
    'Гармонический минор: драматичное, напряжённое звучание с увеличенной секундой между VI и VII♯ ступенями. Характерен для классики, фламенко и джаз-мануш.',
  'melodic minor':
    'Мелодический минор: минорный лад с повышенными VI и VII ступенями; в джазе используется в обе стороны для обыгрывания минорно-мажорных аккордов.',
  dorian:
    'Дорийский лад: минор с повышенной VI ступенью — благородное, тёплое звучание. Широко применяется в фанке, блюз-роке и кельтском фолке.',
  phrygian:
    'Фригийский лад: минор с пониженной II ступенью — тёмное, напряжённое испанское и ближневосточное звучание. Характерен для фламенко и метала.',
  'phrygian dominant':
    'Фригийский доминантовый лад (5-я ступень гармонического минора): ярко выраженный испанский, восточный и клезмерский колорит.',
  lydian:
    'Лидийский лад: мажор с повышенной IV ступенью — мечтательное, парящее, «воздушное» звучание. Популярен в киномузыке и прогрессив-роке.',
  'lydian dominant':
    'Лидийский доминантовый лад (акустический звукоряд): сочетает ♯4 и ♭7, применяется в джазе для доминантсептаккордов с альтерацией ♯11.',
  mixolydian:
    'Миксолидийский лад: мажор с пониженной VII ступенью — энергичный, драйвовый блюзово-роковый характер. Основа классического рока, кантри и блюза.',
  locrian:
    'Локрийский лад: неустойчивый лад с пониженными II и V ступенями (уменьшённое трезвучие на тонике). В джазе применяется поверх полууменьшённых аккордов m7♭5.',
  'major pentatonic':
    'Мажорная пентатоника: 5-ступенный звукоряд без полутонов — лёгкое, солнечное и певучее звучание без диссонансов. Идеален для фолка, кантри и гавайской музыки.',
  'minor pentatonic':
    'Минорная пентатоника: 5-ступенный звукоряд — универсальный стандарт для соло и импровизации в блюзе, роке и поп-музыке.',
  blues:
    'Блюзовая гамма: минорная пентатоника с добавленной «блюзовой нотой» (♭5 / тритоном) для характерного блюзового и джазового напряжения.',
  'major blues':
    'Мажорная блюзовая гамма: мажорная пентатоника с добавленной проходящей ♭3 ступенью; используется в кантри, джазе и ритм-н-блюзе.',
  chromatic:
    'Хроматическая гамма: все 12 полутонов октавы подряд; используется для хроматических опеваний и проходящих линий в джазе.',
  'whole tone':
    'Целотонная гамма: симметричный 6-ступенный звукоряд из одних больших секунд; создаёт зыбкое, импрессионистское звучание (Дебюсси, Телониус Монк).',
  diminished:
    'Уменьшённая гамма (тон-полутон): симметричный 8-ступенный лад для обыгрывания уменьшённых септаккордов dim7.',
  'half-whole diminished':
    'Полутон-тон (доминантовая уменьшённая гамма): симметричный 8-ступенный джазовый лад для альтерированных доминантсептаккордов.',
  altered:
    'Альтерированный лад (Super Locrian): 7-я ступень мелодического минора, содержащая все альтерации доминанты (♭9, ♯9, ♯11, ♭13).',
  'harmonic major':
    'Гармонический мажор: мажорный звукоряд с пониженной VI ступенью; сочетает светлую мажорную терцию с драматичным тяготением.',
  'double harmonic major':
    'Дважды гармонический мажор (византийский звукоряд): симметричный лад с двумя увеличенными секундами, характерный для ближневосточной и балканской музыки.',
  hungarian:
    'Венгерский (цыганский) минор: гармонический минор с повышенной IV ступенью; обладает ярким восточноевропейским драматизмом.',
  'hungarian minor':
    'Венгерский минор: минорный звукоряд с двумя увеличенными секундами (♯4 и ♯7), характерный для венгерской и цыганской музыки.',
  hirajoshi:
    'Хираёси: традиционный японский 5-ступенный звукоряд (1, 2, ♭3, 5, ♭6) с характерным созерцательным звучанием.',
  'in-sen':
    'Ин-сэн: традиционный японский 5-ступенный звукоряд для кото и сякухати (1, ♭2, 4, 5, ♭7).',
  iwato:
    'Ивато: традиционный японский 5-ступенный звукоряд (1, ♭2, 4, ♭5, ♭7) с аскетичным и напряжённым колоритом.',
  kumoi: 'Кумои: японский 5-ступенный звукоряд (1, 2, ♭3, 5, 6), близкий к дорийской пентатонике.',
  pelog: 'Пелог: традиционный звукоряд индонезийского оркестра гамелан (остров Ява и Бали).',
  bebop:
    'Бибоп-гамма: 8-ступенный джазовый звукоряд с добавленной проходящей хроматической нотой для ровного попадания аккордовых звуков на сильные доли.',
  'bebop dominant':
    'Доминантовый бибоп: миксолидийский лад с добавленной большой септимой (7M) в качестве проходящей ноты.',
  'bebop major': 'Мажорный бибоп: натуральный мажор с добавленной проходящей ♯5/♭6 ступенью.',
  'bebop minor':
    'Минорный бибоп: дорийский лад с добавленной большой терцией (3M) в качестве проходящей ноты.',
  prometheus:
    'Прометеев звукоряд («мистический аккорд» Скрябина): 6-ступенный звукоряд 1, 2, 3, ♯4, 6, ♭7.',
  enigmatic:
    'Загадочный звукоряд (Scala enigmatica): редкий 7-ступенный звукоряд, использованный Джузеппе Верди в «Ave Maria».',
};

const SCALE_DESCRIPTIONS_EN: Record<string, string> = {
  major:
    'Major (Ionian): bright, happy, resolved sound. Foundation of classical, pop, folk, and upbeat melodies.',
  ionian:
    'Ionian Mode (Natural Major): clear, open, and harmonically stable seven-note major scale.',
  minor:
    'Natural Minor (Aeolian): emotional, melancholic, reflective mood. Most common scale in pop and rock ballads.',
  aeolian: 'Aeolian Mode (Natural Minor): soft, lyrical minor sound without a raised leading tone.',
  'harmonic minor':
    'Harmonic Minor: dramatic, tense sound featuring an augmented 2nd between ♭6 and 7. Classic in flamenco, neoclassical, and gypsy jazz.',
  'melodic minor':
    'Melodic Minor: minor scale with raised 6th and 7th degrees; widely used in modern jazz improvisation.',
  dorian:
    'Dorian Mode: soulful minor with a raised 6th degree. Classic for funk, blues-rock, and Celtic folk.',
  phrygian:
    'Phrygian Mode: dark minor with a flat 2nd degree, creating Spanish and Middle-Eastern tension. Common in flamenco and metal.',
  'phrygian dominant':
    'Phrygian Dominant (5th mode of harmonic minor): distinct Spanish, Middle-Eastern, and Klezmer flavor.',
  lydian:
    'Lydian Mode: dreamy, floating, uplifting major color with a sharp 4th. Popular in film scores and prog-rock.',
  'lydian dominant':
    'Lydian Dominant (Acoustic scale): combines ♯4 and ♭7; used in jazz over dominant 7♯11 chords.',
  mixolydian: 'Mixolydian Mode: energetic, bluesy rock and country major with a flat 7th.',
  locrian:
    'Locrian Mode: unstable scale with flat 2nd and flat 5th; used in jazz over half-diminished (m7♭5) chords.',
  'major pentatonic':
    'Major Pentatonic: 5-note scale without half-steps — sunny, open, melodic sound ideal for folk, country, and Hawaiian music.',
  'minor pentatonic':
    'Minor Pentatonic: 5-note scale — the universal standard for rock, blues, and pop soloing.',
  blues:
    'Blues Scale: minor pentatonic plus the chromatic "blue note" (♭5) for soulful blues and jazz phrasing.',
  'major blues':
    'Major Blues Scale: major pentatonic with an added ♭3 passing tone; common in country, jazz, and R&B.',
  chromatic:
    'Chromatic Scale: all 12 semitones in sequence; used for chromatic approach notes and passing lines.',
  'whole tone':
    'Whole Tone Scale: symmetrical 6-note scale of whole steps creating a floating, impressionistic color.',
  diminished:
    'Diminished Scale (Whole-Half): symmetrical 8-note scale used over diminished 7th chords.',
  'half-whole diminished':
    'Half-Whole Diminished: symmetrical 8-note jazz scale used over altered dominant 7th chords.',
  altered:
    'Altered Scale (Super Locrian): 7th mode of melodic minor containing all altered dominant tensions (♭9, ♯9, ♯11, ♭13).',
  'harmonic major':
    'Harmonic Major: major scale with a lowered 6th degree, blending bright major 3rd with dramatic tension.',
  'double harmonic major':
    'Double Harmonic Major (Byzantine): symmetrical scale with two augmented 2nds, typical of Middle-Eastern and Balkan music.',
  hungarian:
    'Hungarian (Gypsy) Minor: harmonic minor with a raised 4th degree for dramatic Eastern-European color.',
  'hungarian minor':
    'Hungarian Minor: minor scale with two augmented 2nds (♯4 and ♯7), traditional in Hungarian and Romani music.',
  hirajoshi:
    'Hirajoshi: traditional Japanese 5-note koto scale (1, 2, ♭3, 5, ♭6) with a contemplative atmosphere.',
  'in-sen':
    'In-Sen: traditional Japanese 5-note scale (1, ♭2, 4, 5, ♭7) used in koto and shakuhachi music.',
  iwato:
    'Iwato: traditional Japanese 5-note scale (1, ♭2, 4, ♭5, ♭7) with a stark, tense character.',
  kumoi:
    'Kumoi: traditional Japanese 5-note scale (1, 2, ♭3, 5, 6), closely related to Dorian pentatonic.',
  pelog:
    'Pelog: traditional heptatonic/pentatonic tuning system used in Javanese and Balinese gamelan ensembles.',
  bebop:
    'Bebop Scale: 8-note jazz scale adding a chromatic passing tone so chord tones fall cleanly on downbeats.',
  'bebop dominant': 'Bebop Dominant: Mixolydian scale with an added major 7th passing tone.',
  'bebop major': 'Bebop Major: major scale with an added ♯5/♭6 chromatic passing tone.',
  'bebop minor': 'Bebop Minor: Dorian scale with an added major 3rd passing tone.',
  prometheus: 'Prometheus Scale (Scriabin’s mystic hexachord): 6-note scale 1, 2, 3, ♯4, 6, ♭7.',
  enigmatic:
    'Enigmatic Scale (Scala enigmatica): rare 7-note scale used by Giuseppe Verdi in his "Ave Maria".',
};

/**
 * Возвращает достоверную всплывающую подсказку для гаммы или лада (или undefined, если описания нет).
 */
export function getScaleDescriptionTooltip(
  scaleId: string,
  locale: 'ru' | 'en',
): string | undefined {
  const normalized = scaleId.trim().toLowerCase();
  const dict = locale === 'ru' ? SCALE_DESCRIPTIONS_RU : SCALE_DESCRIPTIONS_EN;
  return dict[normalized];
}
