export interface DegreeCadenceItem {
  id: string;
  mode: 'major' | 'minor';
  relativeMajorDegrees?: boolean;
  label: string;
  numerals: readonly string[];
  descriptionRu: string;
  descriptionEn: string;
}

/**
 * Единый справочник всех классических, джазовых, поп- и рок-прогрессий с проверенными описаниями и реальными произведениями.
 */
export const ALL_DEGREE_CADENCES: readonly DegreeCadenceItem[] = Array.of(
  {
    id: 'pop',
    mode: 'major',
    label: 'Pop Axis (I - V - vi - IV)',
    numerals: Array.of('I', 'V', 'vi', 'IV'),
    descriptionRu:
      'Самая популярная прогрессия современной поп- и рок-музыки: светлое, воодушевляющее и запоминающееся звучание. Примеры: The Beatles — «Let It Be», U2 — «With or Without You», Bob Marley — «No Woman, No Cry», Jason Mraz — «I’m Yours».',
    descriptionEn:
      'The most iconic progression in modern pop and rock: uplifting, anthemic, and emotionally open. Examples: The Beatles — "Let It Be", U2 — "With or Without You", Bob Marley — "No Woman, No Cry", Jason Mraz — "I’m Yours".',
  },
  {
    id: 'sensitive-female',
    mode: 'major',
    label: 'Emotional Pop Axis (vi - IV - I - V)',
    numerals: Array.of('vi', 'IV', 'I', 'V'),
    descriptionRu:
      'Минорный поворот «оси поп-музыки»: начинается с драматичного минора и постепенно раскрывается в светлый мажор. Стили: поп-баллады, инди-рок, саундтреки. Примеры: Adele — «Hello» (куплет), Joan Osborne — «One of Us», Toto — «Africa» (припев).',
    descriptionEn:
      'Minor-rooted rotation of the pop axis: starts reflective and builds toward an uplifting lift. Styles: pop ballads, indie rock, film scores. Examples: Joan Osborne — "One of Us", Toto — "Africa" (chorus), Beyoncé — "If I Were a Boy".',
  },
  {
    id: 'sheeran-axis',
    mode: 'major',
    label: 'Acoustic Pop Rotation (IV - I - V - vi)',
    numerals: Array.of('IV', 'I', 'V', 'vi'),
    descriptionRu:
      'Начинается с мягкой субдоминанты (IV), создавая ощущение полёта и движения с первого такта. Стили: акустический поп, фолк-рок. Примеры: Rihanna — «Umbrella», Taylor Swift — «Clean».',
    descriptionEn:
      'Starts on the subdominant (IV) for an immediate sense of lift and forward motion. Styles: acoustic pop, folk-rock. Examples: Rihanna — "Umbrella", Taylor Swift — "Clean".',
  },
  {
    id: '50s',
    mode: 'major',
    label: '50s Doo-Wop (I - vi - IV - V)',
    numerals: Array.of('I', 'vi', 'IV', 'V'),
    descriptionRu:
      'Классическая гармония 1950-х годов: тёплое, ностальгическое и певучее звучание с плавным басом. Стили: ду-воп, рок-н-ролл, ранний поп. Примеры: Ben E. King — «Stand by Me», The Police — «Every Breath You Take», Elvis Presley — «Blue Moon».',
    descriptionEn:
      'Classic 1950s harmony: warm, nostalgic, and singable with smooth voice leading. Styles: doo-wop, early rock & roll, pop. Examples: Ben E. King — "Stand by Me", The Police — "Every Breath You Take", Led Zeppelin — "D’yer Mak’er".',
  },
  {
    id: 'jazz',
    mode: 'major',
    label: 'Jazz Turnaround (ii7 - V7 - Imaj7)',
    numerals: Array.of('ii7', 'V7', 'Imaj7'),
    descriptionRu:
      'Фундаментальный оборот джазовой гармонии: мягкое движение от минорного септаккорда через напряжённую доминанту в богатую тонику. Стили: джаз, свинг, босса-нова, нео-соул. Примеры: Joseph Kosma — «Autumn Leaves», Bart Howard — «Fly Me to the Moon».',
    descriptionEn:
      'The cornerstone of jazz harmony: smooth motion from minor 7th through dominant tension into a lush major 7th tonic. Styles: jazz, swing, bossa nova, neo-soul. Examples: "Autumn Leaves", Bart Howard — "Fly Me to the Moon".',
  },
  {
    id: 'jazz-vi-turnaround',
    mode: 'major',
    label: 'Extended Jazz Turnaround (ii7 - V7 - Imaj7 - vi7)',
    numerals: Array.of('ii7', 'V7', 'Imaj7', 'vi7'),
    descriptionRu:
      'Замкнутый джазовый круг с переходом в параллельный минор (vi7) для бесконечного мягкого аккомпанемента. Стили: джаз-стандарты, лоу-фай, босса-нова. Примеры: Richard Rodgers — «Blue Moon», «There Will Never Be Another You».',
    descriptionEn:
      'Closed jazz turnaround resolving to vi7 for seamless looping accompaniment. Styles: jazz standards, lo-fi, bossa nova. Examples: "Blue Moon", "There Will Never Be Another You".',
  },
  {
    id: 'andalusian',
    mode: 'minor',
    relativeMajorDegrees: true,
    label: 'Andalusian Cadence (vi - V - IV - III)',
    numerals: Array.of('vi', 'V', 'IV', 'III'),
    descriptionRu:
      'Знаменитая нисходящая испанская каденция (в миноре: i - bVII - bVI - V): страстный, драматичный и выразительный характер. Стили: фламенко, классический рок, латино. Примеры: Ray Charles — «Hit the Road Jack», The Ventures — «Walk, Don’t Run», Del Shannon — «Runaway».',
    descriptionEn:
      'Famous descending Spanish cadence (i - bVII - bVI - V in minor): passionate, dramatic, and driving. Styles: flamenco, classic rock, Latin. Examples: Ray Charles — "Hit the Road Jack", The Ventures — "Walk, Don’t Run", Del Shannon — "Runaway".',
  },
  {
    id: 'andalusian-dominant',
    mode: 'minor',
    relativeMajorDegrees: true,
    label: 'Andalusian Dominant (vi - V - IV - III7)',
    numerals: Array.of('vi', 'V', 'IV', 'III7'),
    descriptionRu:
      'Вариант андалузской каденции с доминантсептаккордом на последней доле для ещё более острого тяготения обратно в минорную тонику. Стили: фламенко, цыганский джаз, поп-рок. Примеры: Gloria Gaynor — «I Will Survive» (основной оборот), Santana — «Smooth».',
    descriptionEn:
      'Andalusian cadence ending on a dominant 7th chord for heightened tension pulling back into the minor tonic. Styles: flamenco, gypsy jazz, Latin rock. Examples: Santana — "Smooth", classic flamenco bulerías.',
  },
  {
    id: 'canon',
    mode: 'major',
    label: 'Pachelbel Canon (I - V - vi - iii - IV - I - IV - V)',
    numerals: Array.of('I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'),
    descriptionRu:
      'Барочная гармоническая последовательность Иоганна Пахельбеля: торжественная, плавная и глубоко мелодичная. Стили: барокко, поп-рок, баллады. Примеры: Johann Pachelbel — «Канон ре мажор», Green Day — «Basket Case», Maroon 5 — «Memories».',
    descriptionEn:
      'Baroque harmonic sequence by Johann Pachelbel: stately, flowing, and deeply melodic. Styles: Baroque, pop-rock, ballads. Examples: Pachelbel’s "Canon in D", Green Day — "Basket Case", Maroon 5 — "Memories".',
  },
  {
    id: 'circle',
    mode: 'major',
    label: 'Circle Progression (vi - ii - V - I)',
    numerals: Array.of('vi', 'ii', 'V', 'I'),
    descriptionRu:
      'Движение аккордов по кварто-квинтовому кругу: естественное, логичное и плавное разрешение каждого аккорда в следующий. Стили: джаз, классика, поп. Примеры: Bart Howard — «Fly Me to the Moon», Gloria Gaynor — «I Will Survive».',
    descriptionEn:
      'Root motion moving in fourths/fifths around the circle: natural, inevitable harmonic pull. Styles: jazz, classical, pop. Examples: "Fly Me to the Moon", Gloria Gaynor — "I Will Survive".',
  },
  {
    id: 'blues',
    mode: 'major',
    label: 'Quick Blues (I7 - IV7 - I7 - V7)',
    numerals: Array.of('I7', 'IV7', 'I7', 'V7'),
    descriptionRu:
      'Сжатый блюзовый оборот на доминантсептаккордах: энергичный, терпкий и ритмичный характер. Стили: блюз, буги-вуги, рок-н-ролл. Примеры: Chuck Berry — «Johnny B. Goode», Elvis Presley — «Hound Dog».',
    descriptionEn:
      'Compact dominant-7th blues turnaround: energetic, gritty, and groove-driven. Styles: blues, boogie-woogie, rock & roll. Examples: Chuck Berry — "Johnny B. Goode", Elvis Presley — "Hound Dog".',
  },
  {
    id: '12-bar-blues',
    mode: 'major',
    label: '12-Bar Blues (I7 - IV7 - I7 - V7 - IV7 - I7)',
    numerals: Array.of('I7', 'I7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'),
    descriptionRu:
      'Каноническая 12-тактовая блюзовая форма: основа блюза, джаза и раннего рок-н-ролла. Примеры: Robert Johnson — «Sweet Home Chicago», B.B. King — «The Thrill Is Gone» (в миноре), Bill Haley — «Rock Around the Clock».',
    descriptionEn:
      'Canonical 12-bar blues form: the structural backbone of blues, jazz, and early rock & roll. Examples: Robert Johnson — "Sweet Home Chicago", Bill Haley — "Rock Around the Clock".',
  },
  {
    id: 'royal',
    mode: 'major',
    label: 'Royal Road (IVmaj7 - V7 - iii7 - vi)',
    numerals: Array.of('IVmaj7', 'V7', 'iii7', 'vi'),
    descriptionRu:
      '«Королевская дорога» (Одо Синко) — эмоциональная, светло-грустная прогрессия с красивым голосоведением. Стили: J-Pop, аниме-саундтреки, R&B, фьюжн. Примеры: Miki Matsubara — «Stay With Me», Mariya Takeuchi — «Plastic Love».',
    descriptionEn:
      'The "Royal Road" (Ōdō Shinkō): bittersweet, soaring, and emotional progression with smooth voice leading. Styles: J-Pop, anime soundtracks, city pop, R&B. Examples: Miki Matsubara — "Stay With Me", Mariya Takeuchi — "Plastic Love".',
  },
  {
    id: 'passamezzo',
    mode: 'major',
    label: 'Passamezzo Moderno / Folk (I - IV - I - V)',
    numerals: Array.of('I', 'IV', 'I', 'V'),
    descriptionRu:
      'Простая и жизнеутверждающая народная гармония эпохи Возрождения, ставшая основой фолка, кантри и рока. Примеры: Ritchie Valens — «La Bamba», The Troggs — «Wild Thing», Bob Dylan — «Blowin’ in the Wind».',
    descriptionEn:
      'Bright, grounded Renaissance folk harmony that became a staple of country, folk, and rock. Examples: Ritchie Valens — "La Bamba", The Troggs — "Wild Thing", Bob Dylan — "Blowin’ in the Wind".',
  },
  {
    id: 'rhythm-changes',
    mode: 'major',
    label: 'Rhythm Changes A-Section (I - vi - ii - V)',
    numerals: Array.of('I', 'vi', 'ii', 'V'),
    descriptionRu:
      'Гармоническая основа знаменитого стандарта Джорджа Гершвина «I Got Rhythm»: лёгкий, свингующий и подвижный характер. Стили: свинг, бибоп, диксиленд. Примеры: George Gershwin — «I Got Rhythm», Duke Ellington — «Cottontail».',
    descriptionEn:
      'Harmonic foundation of George Gershwin’s "I Got Rhythm": buoyant, swinging, and agile. Styles: swing, bebop, Dixieland. Examples: George Gershwin — "I Got Rhythm", Duke Ellington — "Cottontail".',
  },
  {
    id: 'mixolydian-rock',
    mode: 'major',
    label: 'Mixolydian Rock Cadence (I - bVII - IV - I)',
    numerals: Array.of('I', 'bVII', 'IV', 'I'),
    descriptionRu:
      'Драйвовая роковая прогрессия с заимствованной низкой VII ступенью (bVII): мощный, открытый и гимновый характер. Стили: классический рок, брит-поп. Примеры: Lynyrd Skynyrd — «Sweet Home Alabama», The Beatles — «Hey Jude» (финал), Guns N’ Roses — «Sweet Child O’ Mine».',
    descriptionEn:
      'Driving rock cadence featuring the flat-VII chord: bold, open, and anthemic. Styles: classic rock, Britpop. Examples: Lynyrd Skynyrd — "Sweet Home Alabama", The Beatles — "Hey Jude" (coda), Guns N’ Roses — "Sweet Child O’ Mine".',
  },
  {
    id: 'minor-plagal',
    mode: 'major',
    label: 'Borrowed iv Plagal / Mediant (I - III - IV - iv)',
    numerals: Array.of('I', 'III', 'IV', 'iv'),
    descriptionRu:
      'Выразительная прогрессия с мажорной III ступенью и минорной субдоминантой (iv), создающей пронзительное лирическое разрешение. Стили: арт-рок, брит-поп, баллады. Примеры: Radiohead — «Creep», The Hollies — «The Air That I Breathe».',
    descriptionEn:
      'Expressive progression combining a major III chord with a minor subdominant (iv) for a poignant resolution. Styles: art rock, Britpop, ballads. Examples: Radiohead — "Creep", The Hollies — "The Air That I Breathe".',
  },
  {
    id: 'minor-plagal-beatles',
    mode: 'major',
    label: 'Borrowed iv Plagal Cadence (I - IV - iv - I)',
    numerals: Array.of('I', 'IV', 'iv', 'I'),
    descriptionRu:
      'Тёплый плагальный оборот с переходом мажорной IV ступени в минорную iv (хроматическое нисхождение внутри аккорда). Стили: поп, джаз, киномузыка. Примеры: The Beatles — «In My Life», Queen — «Bohemian Rhapsody».',
    descriptionEn:
      'Warm plagal cadence shifting from major IV to minor iv with a tender chromatic inner voice. Styles: pop, jazz, film scores. Examples: The Beatles — "In My Life", Nat King Cole — "Unforgettable".',
  },
  {
    id: 'minor-blues',
    mode: 'minor',
    relativeMajorDegrees: true,
    label: 'Minor Blues Turnaround (vi7 - ii7 - vi7 - III7)',
    numerals: Array.of('vi7', 'ii7', 'vi7', 'III7'),
    descriptionRu:
      'Атмосферный минорный блюз с мягкими септаккордами и напряжённой доминантой в конце квадрата. Стили: минорный блюз, джаз, соул. Примеры: B.B. King — «The Thrill Is Gone», Kenny Burrell — «Chitlins Con Carne».',
    descriptionEn:
      'Moody minor blues turnaround with smooth seventh chords and a sharp dominant pull at the end. Styles: minor blues, jazz, soul. Examples: B.B. King — "The Thrill Is Gone", Kenny Burrell — "Chitlins Con Carne".',
  },
  {
    id: 'mario-cadence',
    mode: 'major',
    label: 'Aeolian Heroic Cadence (bVI - bVII - I)',
    numerals: Array.of('bVI', 'bVII', 'I'),
    descriptionRu:
      'Триумфальная фанфарная каденция с заимствованными из минора ступенями bVI и bVII, разрешающимися в яркий мажор. Стили: саундтреки видеоигр, эпический рок. Примеры: Koji Kondo — «Super Mario Bros.» (тема победы), Queen — «We Are the Champions» (фрагмент).',
    descriptionEn:
      'Triumphant fanfare cadence borrowing bVI and bVII from parallel minor before resolving into bright major I. Styles: video game scores, arena rock. Examples: Koji Kondo — "Super Mario Bros." level clear fanfare.',
  },
  {
    id: '4-5-6-1',
    mode: 'major',
    label: 'Uplifting Cadence (IV - V - vi - I)',
    numerals: Array.of('IV', 'V', 'vi', 'I'),
    descriptionRu:
      'Восходящее движение от субдоминанты через доминанту с обманным оборотом в vi и светлым выходом в тонику. Стили: современный поп, инди, саундтреки.',
    descriptionEn:
      'Ascending motion from IV through V with a deceptive move to vi before resolving to tonic I. Styles: modern pop, indie, cinematic.',
  },
  {
    id: '80s-ballad',
    mode: 'major',
    label: '80s Rock Ballad (I - V - ii - vi)',
    numerals: Array.of('I', 'V', 'ii', 'vi'),
    descriptionRu:
      'Мелодичная рок-баллада 1980-х годов с мягким переходом от доминанты в минорную II ступень. Стили: софт-рок, поп-рок. Примеры: Cyndi Lauper — «Time After Time» (припев).',
    descriptionEn:
      'Melodic 1980s rock ballad feel moving gently from V into minor ii and vi. Styles: soft rock, pop-rock. Examples: Cyndi Lauper — "Time After Time" (chorus).',
  },
  {
    id: 'counting-stars',
    mode: 'major',
    label: 'Pop Axis from vi (vi - I - V - IV)',
    numerals: Array.of('vi', 'I', 'V', 'IV'),
    descriptionRu:
      'Энергичный современный поп-рок оборот, начинающийся с минорной тоники и сразу выходящий в мажорную кульминацию. Стили: поп-рок, инди-поп. Примеры: OneRepublic — «Counting Stars», Avicii — «Wake Me Up».',
    descriptionEn:
      'Energetic modern pop-rock loop starting on minor vi and opening immediately into major I–V–IV. Styles: pop-rock, indie pop. Examples: OneRepublic — "Counting Stars", Avicii — "Wake Me Up".',
  },
  {
    id: 'dorian-rock',
    mode: 'minor',
    label: 'Dorian Rock Groove (i - bIII - bVII - IV)',
    numerals: Array.of('i', 'bIII', 'bVII', 'IV'),
    descriptionRu:
      'Фирменный грув дорийского лада с мажорной IV ступенью в минорной тональности: гипнотическое, блюзово-роковое движение. Стили: классический рок, психоделик-рок, фанк. Примеры: Pink Floyd — «Breathe», Santana — «Oye Como Va», The Doors — «Riders on the Storm».',
    descriptionEn:
      'Signature Dorian groove featuring a major IV chord inside a minor key: hypnotic, earthy rock feel. Styles: classic rock, psychedelic rock, funk. Examples: Pink Floyd — "Breathe", Santana — "Oye Como Va".',
  },
  {
    id: 'daft-punk-groove',
    mode: 'minor',
    relativeMajorDegrees: true,
    label: 'Electronic / Funk Loop (ii - IV - vi - V)',
    numerals: Array.of('ii', 'IV', 'vi', 'V'),
    descriptionRu:
      'Танцевальный фанк- и диско-луп без прямого разрешения в мажорную I ступень, поддерживающий непрерывное движение. Стили: фанк, ню-диско, хаус, электроника.',
    descriptionEn:
      'Groovy funk and nu-disco loop avoiding major tonic I to sustain continuous rhythmic momentum. Styles: funk, nu-disco, house, electronic.',
  },
  {
    id: 'chromatic-descent',
    mode: 'major',
    label: 'Line Cliché Descent (I - Imaj7 - I7 - IV)',
    numerals: Array.of('I', 'Imaj7', 'I7', 'IV'),
    descriptionRu:
      '«Линейное клише» с плавным нисходящим хроматическим голосом (8 → 7 → ♭7 → 6), уводящим в субдоминанту. Стили: баллады, джаз, поп-классика. Примеры: The Beatles — «Something», Billy Joel — «Piano Man» (фрагмент).',
    descriptionEn:
      'Classic "line cliché" featuring a smooth descending chromatic voice (8 → 7 → ♭7 → 6) leading into IV. Styles: ballads, jazz, classic pop. Examples: The Beatles — "Something", Stevie Wonder — "For Once in My Life".',
  },
  {
    id: 'lydian-lift',
    mode: 'major',
    label: 'Lydian Bright Cadence (I - II - IV - I)',
    numerals: Array.of('I', 'II', 'IV', 'I'),
    descriptionRu:
      'Светлая, «парящая» прогрессия с мажорной II ступенью (побочной доминантой с лидийским оттенком), разрешающейся через IV в тонику. Стили: поп-рок, фолк-рок. Примеры: The Beatles — «Eight Days a Week», CeeLo Green — «Forget You».',
    descriptionEn:
      'Bright, soaring progression using a major II chord (Lydian color) resolving via IV back to I. Styles: pop-rock, folk-rock. Examples: The Beatles — "Eight Days a Week", CeeLo Green — "Forget You".',
  },
  {
    id: 'neo-soul-cycle',
    mode: 'major',
    label: 'Neo-Soul Cadence (IVmaj7 - iii7 - ii7 - Imaj7)',
    numerals: Array.of('IVmaj7', 'iii7', 'ii7', 'Imaj7'),
    descriptionRu:
      'Бархатистый нисходящий ступенчатый оборот на больших и малых септаккордах: расслабленное, тёплое звучание. Стили: нео-соул, R&B, джаз-хоп. Примеры: Bill Withers — «Just the Two of Us» (в минорном варианте), Alicia Keys — «If I Ain’t Got You».',
    descriptionEn:
      'Velvety stepwise descent of seventh chords: relaxed, warm, and soulful. Styles: neo-soul, R&B, jazz-hop. Examples: Alicia Keys — "If I Ain’t Got You", classic R&B slow jams.',
  },
  {
    id: 'bossa-turnaround',
    mode: 'major',
    label: 'Bossa Nova Turnaround (Imaj7 - II7 - ii7 - V7)',
    numerals: Array.of('Imaj7', 'II7', 'ii7', 'V7'),
    descriptionRu:
      'Классический оборот бразильской босса-новы с побочной доминантой II7, плавно переходящей в ii7. Стили: босса-нова, самба-джаз. Примеры: Antônio Carlos Jobim — «The Girl from Ipanema» («Garota de Ipanema»).',
    descriptionEn:
      'Classic Brazilian bossa nova progression using secondary dominant II7 smoothing into ii7. Styles: bossa nova, samba-jazz. Examples: Antônio Carlos Jobim — "The Girl from Ipanema".',
  },
  {
    id: 'folia-renaissance',
    mode: 'minor',
    label: 'La Folia Variations (i - V - i - bVII - bIII - bVII - i - V)',
    numerals: Array.of('i', 'V', 'i', 'bVII', 'bIII', 'bVII', 'i', 'V'),
    descriptionRu:
      'Одна из старейших европейских гармонических тем (XV–XVII века), на которую писали вариации Вивальди, Корелли, Бах и Рахманинов: торжественный и драматичный характер.',
    descriptionEn:
      'One of Europe’s oldest harmonic themes (15th–17th centuries), arranged by Corelli, Vivaldi, Bach, and Rachmaninoff: stately and dramatic.',
  },
  {
    id: 'romanesca',
    mode: 'minor',
    label: 'Romanesca / Greensleeves (bIII - bVII - i - V)',
    numerals: Array.of('bIII', 'bVII', 'i', 'V'),
    descriptionRu:
      'Старинная ренессансная гармония «Романеска»: благородное, балладное и слегка сказочное звучание. Примеры: английская народная баллада «Greensleeves» («Зелёные рукава»).',
    descriptionEn:
      'Renaissance "Romanesca" harmony: noble, ballad-like, and timeless. Examples: Traditional English ballad "Greensleeves".',
  },
  {
    id: 'phrygian-vamp',
    mode: 'minor',
    label: 'Spanish Phrygian Vamp (i - bII - bIII - bII)',
    numerals: Array.of('i', 'bII', 'bIII', 'bII'),
    descriptionRu:
      'Напряжённое колебание между тоникой и низкой II ступенью (неаполитанским аккордом bII): яркий испанский и восточный характер. Стили: фламенко, саундтреки, метал. Примеры: Dick Dale — «Misirlou» (фрагмент), классические малагеньи фламенко.',
    descriptionEn:
      'Tense oscillation between tonic and flat-II (Neapolitan chord): unmistakable Spanish and Middle-Eastern color. Styles: flamenco, surf rock, metal. Examples: Traditional flamenco malagueña.',
  },
  {
    id: 'dorian-shuttle',
    mode: 'minor',
    label: 'Dorian Two-Chord Vamp (i - IV)',
    numerals: Array.of('i', 'IV'),
    descriptionRu:
      'Гипнотическое маятниковое чередование минорной тоники и мажорной IV ступени дорийского лада (например, Am – D). Стили: психоделик-рок, фанк, блюз-рок. Примеры: Pink Floyd — «Another Brick in the Wall (Part 2)», Chris Isaak — «Wicked Game» (куплет в Bm – E).',
    descriptionEn:
      'Hypnotic two-chord Dorian pendulum alternating between minor i and major IV (such as Am – D). Styles: psychedelic rock, funk, blues-rock. Examples: Pink Floyd — "Another Brick in the Wall (Part 2)", Santana — "Oye Como Va".',
  },
  {
    id: 'minor-plagal-open',
    mode: 'major',
    label: 'Half Borrowed iv Cadence (I - IV - iv)',
    numerals: Array.of('I', 'IV', 'iv'),
    descriptionRu:
      'Лирический переход из мажорной субдоминанты в минорную (например, C – F – Fm) без немедленного разрешения, создающий светлую ностальгию и «зависание». Стили: поп-баллады, инди, киномузыка. Примеры: Frank Ocean — «Moon River», Oasis — «Don’t Look Back in Anger» (переход).',
    descriptionEn:
      'Lyrical shift from major IV to minor iv (such as C – F – Fm) creating nostalgic tension before resolving. Styles: pop ballads, indie, film scores. Examples: classic cinema ballads and Britpop bridges.',
  },
  {
    id: 'aeolian-stepback',
    mode: 'minor',
    label: 'Aeolian Rock Step-Back (i - bVII - bVI - bVII)',
    numerals: Array.of('i', 'bVII', 'bVI', 'bVII'),
    descriptionRu:
      'Эпический роковый ход от минорной тоники вниз к bVI и обратно через bVII (например, Am – G – F – G). Стили: хард-рок, хеви-метал, саундтреки. Примеры: Bob Dylan / Jimi Hendrix — «All Along the Watchtower», Iron Maiden — «Fear of the Dark».',
    descriptionEn:
      'Epic rock progression stepping down from minor i to bVI and climbing back via bVII (such as Am – G – F – G). Styles: hard rock, metal, cinematic scores. Examples: Jimi Hendrix — "All Along the Watchtower", Iron Maiden — "Fear of the Dark".',
  },
  {
    id: 'tritone-sub',
    mode: 'major',
    label: 'Tritone Substitution (ii7 - bII7 - Imaj7)',
    numerals: Array.of('ii7', 'bII7', 'Imaj7'),
    descriptionRu:
      'Классическая джазовая тритоновая замена доминанты V7 на bII7 (например, Dm7 – Db7 – Cmaj7): оба аккорда делят один и тот же тритон, но bII7 создаёт плавный хроматический спуск баса на полтона в тонику. Стили: бибоп, современный джаз, босса-нова.',
    descriptionEn:
      'Classic jazz tritone substitution replacing V7 with bII7 (such as Dm7 – Db7 – Cmaj7): both chords share the exact same tritone while bII7 creates a smooth half-step chromatic bass resolution into the tonic. Styles: bebop, modern jazz, bossa nova.',
  },
  {
    id: 'backdoor-cadence',
    mode: 'major',
    label: 'Backdoor Cadence (iv7 - bVII7 - Imaj7)',
    numerals: Array.of('iv7', 'bVII7', 'Imaj7'),
    descriptionRu:
      'Джазовый «чёрный ход» (Backdoor Progression): разрешение в мажорную тонику не через обычную доминанту V7, а через минорную субдоминанту iv7 и септаккорд низкой VII ступени bVII7 (например, Fm7 – Bb7 – Cmaj7). Стили: джаз, соул, R&B, поп-баллады. Примеры: The Beatles — «Lady Madonna» (фрагмент), классические стандарты свинга.',
    descriptionEn:
      'Jazz "Backdoor" resolution into major tonic via minor iv7 and flat-VII dominant bVII7 (such as Fm7 – Bb7 – Cmaj7) instead of V7. Styles: jazz, soul, R&B, pop ballads.',
  },
  {
    id: 'ragtime-secondary-dom',
    mode: 'major',
    label: 'Secondary Dominant V7/ii (I - VI7 - ii7 - V7)',
    numerals: Array.of('I', 'VI7', 'ii7', 'V7'),
    descriptionRu:
      'Оборот с побочной доминантой VI7, которая временно превращает VI ступень в доминантсептаккорд и остро тянет в ii7 (например, C – A7 – Dm7 – G7). Стили: рэгтайм, диксиленд, свинг, поп-классика. Примеры: «Heart and Soul», «Blue Moon» (вариации).',
    descriptionEn:
      'Turnaround featuring secondary dominant VI7 pulling sharply into ii7 before V7 (such as C – A7 – Dm7 – G7). Styles: ragtime, Dixieland, swing, vintage pop.',
  },
  {
    id: 'minor-jazz-ii-v-i',
    mode: 'minor',
    label: 'Minor Jazz Turnaround (ii7b5 - V7 - i)',
    numerals: Array.of('ii7b5', 'V7', 'i'),
    descriptionRu:
      'Базовый минорный джазовый оборот iiø7 – V7 – i с полууменьшённым септаккордом на II ступени и мажорной доминантой из гармонического минора (например, Dm7b5 – G7 – Cm). Стили: джаз, босса-нова, танго. Примеры: «Autumn Leaves», «Blue Bossa», «Softly, As in a Morning Sunrise».',
    descriptionEn:
      'Essential minor jazz iiø7 – V7 – i cadence combining a half-diminished 7th chord on degree ii with a harmonic-minor dominant V7 (such as Dm7b5 – G7 – Cm). Styles: jazz, bossa nova, tango. Examples: "Autumn Leaves", "Blue Bossa".',
  },
  {
    id: 'deceptive-cadence',
    mode: 'major',
    label: 'Deceptive Cadence (I - IV - V - vi)',
    numerals: Array.of('I', 'IV', 'V', 'vi'),
    descriptionRu:
      'Прерванная (обманная) каденция: после напряжённой доминанты V слушатель ожидает возврата в мажорную тонику I, но гармония уходит в параллельный минор vi (например, C – F – G – Am), продлевая музыкальную фразу. Стили: классика, поп, рок, баллады.',
    descriptionEn:
      'Deceptive cadence: after dominant V sets up an expected resolution to I, the harmony steps into relative minor vi (such as C – F – G – Am) to extend the phrase emotionally. Styles: classical, pop, rock, ballads.',
  },
  {
    id: 'aeolian-minor-1-4-5',
    mode: 'minor',
    label: 'Natural Minor Cycle (i - iv - bVII - i)',
    numerals: Array.of('i', 'iv', 'bVII', 'i'),
    descriptionRu:
      'Мягкий эолийский минорный оборот без повышенной VII ступени: минорная субдоминанта iv сменяется мажорной VII ступенью натурального минора (например, Am – Dm – G – Am). Стили: фолк-рок, русский рок, инди. Примеры: Кино — «Группа крови» (основной ход).',
    descriptionEn:
      'Smooth Aeolian minor cycle without a raised leading tone: minor subdominant iv moves through natural-minor VII back to i (such as Am – Dm – G – Am). Styles: folk-rock, indie, acoustic rock.',
  },
  {
    id: 'picardy-third',
    mode: 'minor',
    label: 'Picardy Third Resolution (i - iv - V7 - I)',
    numerals: Array.of('i', 'iv', 'V7', 'I'),
    descriptionRu:
      '«Пикардийская терция» (Tierce de Picardie): старинный приём эпохи Барокко и Ренессанса, когда произведение в минорной тональности неожиданно завершается светлым мажорным тоническим трезвучием (например, Cm – Fm – G7 – C). Стили: барокко, классика, рок-баллады.',
    descriptionEn:
      'The Picardy Third (Tierce de Picardie): a classic Renaissance and Baroque device where a minor-key progression resolves unexpectedly into a bright major tonic triad (such as Cm – Fm – G7 – C). Styles: Baroque, classical, rock ballads.',
  },
  {
    id: 'secondary-dom-iii7',
    mode: 'major',
    label: 'Secondary Dominant V7/vi (I - III7 - vi - IV)',
    numerals: Array.of('I', 'III7', 'vi', 'IV'),
    descriptionRu:
      'Выразительный поп- и рок-ход, где вместо минорной III ступени ставится мажорный септаккорд III7, служащий доминантой к параллельному минору vi (например, C – E7 – Am – F). Стили: инди-рок, поп-баллады, соул. Примеры: Oasis — «Don’t Look Back in Anger», Otis Redding — «(Sittin’ On) The Dock of the Bay».',
    descriptionEn:
      'Expressive pop and rock progression replacing minor iii with dominant III7 to pull strongly into relative minor vi (such as C – E7 – Am – F). Styles: indie rock, pop ballads, soul. Examples: Oasis — "Don’t Look Back in Anger".',
  },
  {
    id: 'passamezzo-antico',
    mode: 'minor',
    label: 'Passamezzo Antico (i - bVII - i - V - bIII - bVII - i - V - i)',
    numerals: Array.of('i', 'bVII', 'i', 'V', 'bIII', 'bVII', 'i', 'V', 'i'),
    descriptionRu:
      'Ренессансная гармоническая форма XVI века (итал. Passamezzo Antico) — минорный аналог пассамеццо, ставший основой английских баллад («Greensleeves») и народной европейской музыки.',
    descriptionEn:
      '16th-century Renaissance ground bass (Passamezzo Antico) — the minor-mode counterpart that shaped English ballads ("Greensleeves") and European folk traditions.',
  },
  {
    id: 'bergamasca-ground',
    mode: 'major',
    label: 'Bergamasca Ground Bass (I - IV - V - I)',
    numerals: Array.of('I', 'IV', 'V', 'I'),
    descriptionRu:
      'Классическая барочная и народная каденция «Бергамаска» (Т – S – D – Т): эталонное функциональное равновесие тоники, субдоминанты и доминанты. Примеры: Иоганн Себастьян Бах — «Гольдберг-вариации» (Quodlibet), Ritchie Valens — «La Bamba».',
    descriptionEn:
      'Classic Baroque and folk Bergamasca cadence (T – S – D – T): the purest functional balance of tonic, subdominant, and dominant. Examples: J.S. Bach — "Goldberg Variations" (Quodlibet), Ritchie Valens — "La Bamba".',
  },
  {
    id: 'house-of-rising-sun',
    mode: 'minor',
    label: 'House of the Rising Sun (i - bIII - IV - bVI - i - bIII - V7)',
    numerals: Array.of('i', 'bIII', 'IV', 'bVI', 'i', 'bIII', 'V7'),
    descriptionRu:
      'Знаменитая фолк-блюзовая секвенция в размере 6/8 с дорийской мажорной IV ступенью и острой доминантой V7 в конце фразы. Примеры: The Animals — «The House of the Rising Sun», Bob Dylan.',
    descriptionEn:
      'Famous 6/8 folk-blues sequence combining a Dorian major IV chord with a sharp dominant V7 turnaround. Examples: The Animals — "The House of the Rising Sun".',
  },
  {
    id: 'hotel-california-cycle',
    mode: 'minor',
    label: 'Hotel California Cycle (i - V - bVII - IV - bVI - bIII - iv - V)',
    numerals: Array.of('i', 'V', 'bVII', 'IV', 'bVI', 'bIII', 'iv', 'V'),
    descriptionRu:
      'Культовая 8-тактовая нисходящая секвенция с хроматическим басом и чередованием гармонического и дорийского минора. Примеры: Eagles — «Hotel California», Jethro Tull — «We Used to Know».',
    descriptionEn:
      'Iconic 8-bar descending sequence with chromatic bass motion blending harmonic and Dorian minor colors. Examples: Eagles — "Hotel California".',
  },
  {
    id: 'hey-joe-circle-up',
    mode: 'major',
    label: 'Hey Joe Fifths Ascent (bVI - bIII - bVII - IV - I)',
    numerals: Array.of('bVI', 'bIII', 'bVII', 'IV', 'I'),
    descriptionRu:
      'Восходящий шаг по квинтовому кругу из заимствованных аккордов (C – G – D – A – E в ми мажоре), разрешающийся в яркую мажорную тонику. Примеры: Jimi Hendrix — «Hey Joe», Deep Purple — «Hush».',
    descriptionEn:
      'Ascending fifths sequence from borrowed flat degrees (C – G – D – A – E in E major) resolving into a bright major tonic. Examples: Jimi Hendrix — "Hey Joe".',
  },
  {
    id: 'hallelujah-verse',
    mode: 'major',
    label: 'Hallelujah Verse (I - vi - I - vi - IV - V - I - V)',
    numerals: Array.of('I', 'vi', 'I', 'vi', 'IV', 'V', 'I', 'V'),
    descriptionRu:
      'Певучая балладная форма Леонарда Коэна в размере 6/8 с мягким колебанием между тоникой и параллельным минором перед выходом в субдоминанту и доминанту. Примеры: Leonard Cohen / Jeff Buckley — «Hallelujah».',
    descriptionEn:
      'Leonard Cohen’s lyrical 6/8 ballad form alternating between tonic I and relative minor vi before moving to IV and V. Examples: Leonard Cohen / Jeff Buckley — "Hallelujah".',
  },
  {
    id: 'knockin-heavens-door',
    mode: 'major',
    label: "Knockin' on Heaven's Door (I - V - ii - I - V - IV)",
    numerals: Array.of('I', 'V', 'ii', 'I', 'V', 'IV'),
    descriptionRu:
      'Классическая фолк-роковая прогрессия Боба Дилана, где в первой половине фразы после доминанты звучит минорная II ступень (ii), а во второй — мажорная IV ступень. Примеры: Bob Dylan / Guns N’ Roses — «Knockin’ on Heaven’s Door».',
    descriptionEn:
      'Bob Dylan’s classic folk-rock progression pairing minor ii in the first half with major IV in the second half. Examples: Bob Dylan / Guns N’ Roses — "Knockin’ on Heaven’s Door".',
  },
  {
    id: 'la-bamba-rock-n-roll',
    mode: 'major',
    label: 'Garage Rock & R&B Riff (I - IV - V - IV)',
    numerals: Array.of('I', 'IV', 'V', 'IV'),
    descriptionRu:
      'Зажигательный танцевальный оборот гаражного рока и раннего рок-н-ролла, возвращающийся в тонику через субдоминанту. Примеры: The Troggs — «Wild Thing», The Kingsmen — «Louie Louie».',
    descriptionEn:
      'Upbeat garage rock and early rock & roll groove returning to the tonic through the subdominant. Examples: The Troggs — "Wild Thing", The Kingsmen — "Louie Louie".',
  },
  {
    id: 'wonderwall-verse',
    mode: 'minor',
    label: 'Wonderwall Dorian-Mixolydian (im7 - bIIImaj7 - bVIIsus4 - IVsus4)',
    numerals: Array.of('im7', 'bIIImaj7', 'bVIIsus4', 'IVsus4'),
    descriptionRu:
      'Знаменитая брит-поп прогрессия с общими верхними нотами (педалью), объединяющая дорийский минор и суспендированные септаккорды. Примеры: Oasis — «Wonderwall», Green Day — «Boulevard of Broken Dreams».',
    descriptionEn:
      'Signature Britpop progression with common-tone upper pedal notes blending Dorian minor and suspended chords. Examples: Oasis — "Wonderwall".',
  },
  {
    id: 'sweet-home-alabama',
    mode: 'major',
    label: 'Southern Rock Mixolydian (V - IV - I - I)',
    numerals: Array.of('V', 'IV', 'I', 'I'),
    descriptionRu:
      'Миксолидийский нисходящий рифф южного рока (D – C – G в соль мажоре), создающий открытое, раскатистое гитарное звучание. Примеры: Lynyrd Skynyrd — «Sweet Home Alabama», Warren Zevon — «Werewolves of London».',
    descriptionEn:
      'Descending Mixolydian Southern rock riff (D – C – G in G major) with an open, rolling guitar feel. Examples: Lynyrd Skynyrd — "Sweet Home Alabama".',
  },
  {
    id: 'country-roads-chorus',
    mode: 'major',
    label: 'Country Roads Chorus (I - vi - V - IV - I)',
    numerals: Array.of('I', 'vi', 'V', 'IV', 'I'),
    descriptionRu:
      'Тёплый кантри-фолк припев с нисходящим шагом от параллельного минора через доминанту и субдоминанту обратно в тонику. Примеры: John Denver — «Take Me Home, Country Roads».',
    descriptionEn:
      'Warm country-folk chorus stepping down from relative minor vi through V and IV back to the tonic. Examples: John Denver — "Take Me Home, Country Roads".',
  },
  {
    id: 'no-woman-no-cry',
    mode: 'major',
    label: 'Reggae Ballad Progression (I - V/VII - vi - IV - I - IV - I - V)',
    numerals: Array.of('I', 'V/VII', 'vi', 'IV', 'I', 'IV', 'I', 'V'),
    descriptionRu:
      'Душевная регги-баллада с плавным нисходящим басом (I → V/VII → vi → IV) и плагальным кадансом в конце куплета. Примеры: Bob Marley & The Wailers — «No Woman, No Cry».',
    descriptionEn:
      'Soulful reggae ballad featuring a smooth descending bassline (I → V/VII → vi → IV) and a plagal cadence. Examples: Bob Marley — "No Woman, No Cry".',
  },
  {
    id: 'let-it-be-chorus',
    mode: 'major',
    label: 'Let It Be Chorus (vi - V - IV - I - I - V - IV - I)',
    numerals: Array.of('vi', 'V', 'IV', 'I', 'I', 'V', 'IV', 'I'),
    descriptionRu:
      'Светлый госпел-поп припев с плагальным спуском V → IV → I, ставший эталоном фортепианных баллад. Примеры: The Beatles — «Let It Be».',
    descriptionEn:
      'Uplifting gospel-pop chorus with a plagal V → IV → I descent, a benchmark for piano ballads. Examples: The Beatles — "Let It Be".',
  },
  {
    id: 'yesterday-opening',
    mode: 'major',
    label: 'Yesterday Opening (I - vii7b5 - III7 - vi - IV - V7 - I)',
    numerals: Array.of('I', 'vii7b5', 'III7', 'vi', 'IV', 'V7', 'I'),
    descriptionRu:
      'Изящный 7-тактовый период Пола Маккартни с минорным оборотом iiø7 – V7/vi в параллельный минор и плавным возвратом в мажорную тонику. Примеры: The Beatles — «Yesterday».',
    descriptionEn:
      'Paul McCartney’s graceful 7-bar phrase using a minor iiø7 – V7/vi turnaround into the relative minor before resolving back to major. Examples: The Beatles — "Yesterday".',
  },
  {
    id: 'imagine-verse',
    mode: 'major',
    label: 'Imagine Verse (I - Imaj7 - IV - I - Imaj7 - IV)',
    numerals: Array.of('I', 'Imaj7', 'IV', 'I', 'Imaj7', 'IV'),
    descriptionRu:
      'Мягкое плагальное чередование тоники с большой септимой (Imaj7) и субдоминанты (IV), создающее спокойную, созерцательную атмосферу. Примеры: John Lennon — «Imagine».',
    descriptionEn:
      'Gentle plagal alternation between tonic major 7th (Imaj7) and subdominant (IV) creating a calm, contemplative mood. Examples: John Lennon — "Imagine".',
  },
  {
    id: 'dont-look-back-anger',
    mode: 'major',
    label: "Don't Look Back in Anger (I - V - vi - III - IV - V - I)",
    numerals: Array.of('I', 'V', 'vi', 'III', 'IV', 'V', 'I'),
    descriptionRu:
      'Гимновая брит-поп баллада, вдохновлённая «Каноном» Пахельбеля, но использующая мажорную III ступень перед субдоминантой. Примеры: Oasis — «Don’t Look Back in Anger».',
    descriptionEn:
      'Anthemic Britpop ballad inspired by Pachelbel’s Canon, using a major III chord leading into the subdominant. Examples: Oasis — "Don’t Look Back in Anger".',
  },
  {
    id: 'space-oddity-lift',
    mode: 'major',
    label: 'Space Oddity Lift (I - III7 - IV - iv - I)',
    numerals: Array.of('I', 'III7', 'IV', 'iv', 'I'),
    descriptionRu:
      'Кинематографическое сочетание побочной доминанты III7 и минорного плагального оборота IV → iv → I. Примеры: David Bowie — «Space Oddity», Radiohead — «Creep».',
    descriptionEn:
      'Cinematic blend of secondary dominant III7 and minor plagal resolution IV → iv → I. Examples: David Bowie — "Space Oddity".',
  },
  {
    id: 'all-along-watchtower',
    mode: 'minor',
    label: 'Watchtower Aeolian Loop (i - bVII - bVI - bVII - i)',
    numerals: Array.of('i', 'bVII', 'bVI', 'bVII', 'i'),
    descriptionRu:
      'Эолийский роковый маятник (Am – G – F – G – Am), создающий бесконечное эпическое напряжение без использования гармонической доминанты. Примеры: Bob Dylan / Jimi Hendrix — «All Along the Watchtower».',
    descriptionEn:
      'Aeolian rock pendulum (Am – G – F – G – Am) sustaining epic momentum without a harmonic dominant. Examples: Jimi Hendrix — "All Along the Watchtower".',
  },
  {
    id: 'smells-like-teen-spirit',
    mode: 'minor',
    label: 'Grunge Fourths Riff (i - iv - bIII - bVI)',
    numerals: Array.of('i', 'iv', 'bIII', 'bVI'),
    descriptionRu:
      'Знаменитый гранж-рифф на квартовых скачках (Fm – Bbm – Ab – Db в фа миноре), сочетающий агрессию панка и поп-мелодизм. Примеры: Nirvana — «Smells Like Teen Spirit».',
    descriptionEn:
      'Iconic fourth-leaping grunge riff (Fm – Bbm – Ab – Db in F minor) combining punk energy with pop hooks. Examples: Nirvana — "Smells Like Teen Spirit".',
  },
  {
    id: 'nothing-else-matters',
    mode: 'minor',
    label: 'Metal Ballad Arpeggio (i - iv - bVII - bIII - V7 - i)',
    numerals: Array.of('i', 'iv', 'bVII', 'bIII', 'V7', 'i'),
    descriptionRu:
      'Лирическая рок-баллада с движением по квинтовому кругу в миноре и классической гармонической доминантой V7 в конце фразы. Примеры: Metallica — «Nothing Else Matters».',
    descriptionEn:
      'Lyrical rock ballad moving around the minor circle of fifths and resolving via harmonic dominant V7. Examples: Metallica — "Nothing Else Matters".',
  },
  {
    id: 'sultans-of-swing',
    mode: 'minor',
    label: 'Sultans of Swing Verse (i - bVII - bVI - V7)',
    numerals: Array.of('i', 'bVII', 'bVI', 'V7'),
    descriptionRu:
      'Изящный гитарный блюз-рок с андалузским нисхождением в миноре (Dm – C – Bb – A7). Примеры: Dire Straits — «Sultans of Swing».',
    descriptionEn:
      'Crisp guitar blues-rock built on a minor Andalusian descent (Dm – C – Bb – A7). Examples: Dire Straits — "Sultans of Swing".',
  },
  {
    id: 'wicked-game-loop',
    mode: 'minor',
    label: 'Wicked Game Dorian Triad (i - bVII - IV - IV)',
    numerals: Array.of('i', 'bVII', 'IV', 'IV'),
    descriptionRu:
      'Гипнотический трёхаккордовый дорийский оборот (Bm – A – E), создающий томное, атмосферное звучание. Примеры: Chris Isaak — «Wicked Game».',
    descriptionEn:
      'Hypnotic three-chord Dorian loop (Bm – A – E) creating a moody, atmospheric dream-rock sound. Examples: Chris Isaak — "Wicked Game".',
  },
  {
    id: 'fly-me-to-the-moon',
    mode: 'minor',
    label: 'Fly Me to the Moon (im7 - iv7 - bVII7 - bIIImaj7 - bVImaj7 - ii7b5 - V7 - im7)',
    numerals: Array.of('im7', 'iv7', 'bVII7', 'bIIImaj7', 'bVImaj7', 'ii7b5', 'V7', 'im7'),
    descriptionRu:
      'Эталонный джазовый стандарт Барта Ховарда, построенный на полном диатоническом секвенционном круге с выходом в параллельный мажор и возвратом в минор. Примеры: Frank Sinatra — «Fly Me to the Moon».',
    descriptionEn:
      'Bart Howard’s quintessential jazz standard built on a full diatonic circle sequence visiting the relative major before returning to minor. Examples: Frank Sinatra — "Fly Me to the Moon".',
  },
  {
    id: 'autumn-leaves-full',
    mode: 'minor',
    label: 'Autumn Leaves Minor Form (iv7 - bVII7 - bIIImaj7 - bVImaj7 - ii7b5 - V7 - i)',
    numerals: Array.of('iv7', 'bVII7', 'bIIImaj7', 'bVImaj7', 'ii7b5', 'V7', 'i'),
    descriptionRu:
      'Главный учебный стандарт джазовой импровизации: объединяет мажорный оборот ii–V–I в параллельный мажор и минорный оборот iiø7–V7–i. Примеры: Joseph Kosma — «Autumn Leaves» («Опавшие листья»).',
    descriptionEn:
      'The ultimate jazz improvisation standard combining a major ii–V–I into the relative major with a minor iiø7–V7–i cadence. Examples: Joseph Kosma — "Autumn Leaves".',
  },
  {
    id: 'blue-bossa-form',
    mode: 'minor',
    label: 'Blue Bossa Minor Form (im7 - iv7 - ii7b5 - V7b9 - im7)',
    numerals: Array.of('im7', 'iv7', 'ii7b5', 'V7b9', 'im7'),
    descriptionRu:
      'Классическая джазовая босса-нова Кенни Дорэма с альтерированной доминантой V7b9. Примеры: Kenny Dorham — «Blue Bossa».',
    descriptionEn:
      'Kenny Dorham’s classic minor jazz bossa nova featuring an altered dominant V7b9 resolution. Examples: Kenny Dorham — "Blue Bossa".',
  },
  {
    id: 'take-the-a-train',
    mode: 'major',
    label: 'Take the A Train (Imaj7 - II7 - ii7 - V7 - Imaj7)',
    numerals: Array.of('Imaj7', 'II7', 'ii7', 'V7', 'Imaj7'),
    descriptionRu:
      'Знаменитая тема оркестра Дюка Эллингтона (автор Билли Стрэйхорн) с яркой мажорной II7 ступенью (лидийская доминанта V7/V). Примеры: Duke Ellington — «Take the A Train».',
    descriptionEn:
      'Billy Strayhorn’s signature Duke Ellington theme highlighting the bright major II7 (V7/V) chord. Examples: Duke Ellington — "Take the A Train".',
  },
  {
    id: 'all-of-me-opening',
    mode: 'major',
    label: 'All of Me Opening (Imaj7 - III7 - VI7 - ii7)',
    numerals: Array.of('Imaj7', 'III7', 'VI7', 'ii7'),
    descriptionRu:
      'Классический свинговый стандарт 1931 года с цепочкой побочных доминант III7 → VI7 → ii7. Примеры: Gerald Marks & Seymour Simons — «All of Me».',
    descriptionEn:
      '1931 swing standard driven by a chain of secondary dominants III7 → VI7 → ii7. Examples: "All of Me".',
  },
  {
    id: 'lady-bird-turnaround',
    mode: 'major',
    label: 'Lady Bird Turnaround (Imaj7 - bIIImaj7 - bVImaj7 - bIImaj7)',
    numerals: Array.of('Imaj7', 'bIIImaj7', 'bVImaj7', 'bIImaj7'),
    descriptionRu:
      'Знаменитый джазовый turnaround Тадда Дамерона из четырёх больших мажорных септаккордов, шагающих по малым терциям и разрешающихся в тонику на полтона вниз. Примеры: Tadd Dameron — «Lady Bird», Miles Davis — «Half Nelson».',
    descriptionEn:
      'Tadd Dameron’s celebrated jazz turnaround of four major 7th chords moving in minor thirds and resolving down a half-step into the tonic. Examples: Tadd Dameron — "Lady Bird".',
  },
  {
    id: 'rhythm-changes-bridge',
    mode: 'major',
    label: 'Rhythm Changes Bridge (III7 - VI7 - II7 - V7)',
    numerals: Array.of('III7', 'VI7', 'II7', 'V7'),
    descriptionRu:
      'Бридж формы «Rhythm Changes» (E7 – A7 – D7 – G7 в до мажоре): непрерывная цепь доминантсептаккордов по квартовому кругу, возвращающая в тонику. Примеры: George Gershwin — «I Got Rhythm», Sonny Rollins — «Oleo».',
    descriptionEn:
      'The "Rhythm Changes" bridge (E7 – A7 – D7 – G7 in C major): an unbroken chain of dominant 7ths around the circle of fourths. Examples: "I Got Rhythm", "Oleo".',
  },
  {
    id: 'minor-swing-django',
    mode: 'minor',
    label: 'Minor Swing Gypsy Jazz (im6 - iv6 - im6 - V7 - iv6 - im6 - V7 - im6)',
    numerals: Array.of('im6', 'iv6', 'im6', 'V7', 'iv6', 'im6', 'V7', 'im6'),
    descriptionRu:
      'Визитная карточка цыганского джаза (джаз-мануш) Джанго Рейнхардта и Стефана Граппелли с характерными минорными секстаккордами im6 и iv6. Примеры: Django Reinhardt — «Minor Swing».',
    descriptionEn:
      'The signature gypsy jazz standard by Django Reinhardt and Stéphane Grappelli featuring minor 6th chords im6 and iv6. Examples: Django Reinhardt — "Minor Swing".',
  },
  {
    id: 'song-for-my-father',
    mode: 'minor',
    label: 'Song for My Father Latin Jazz (im7 - bVII7 - bVI7 - V7alt - im7)',
    numerals: Array.of('im7', 'bVII7', 'bVI7', 'V7alt', 'im7'),
    descriptionRu:
      'Афро-кубинский джазовый стандарт Хораса Сильвера на септаккордах андалузской каденции. Примеры: Horace Silver — «Song for My Father», Steely Dan — «Rikki Don’t Lose That Number».',
    descriptionEn:
      'Horace Silver’s Afro-Cuban jazz standard built on seventh-chord Andalusian harmony. Examples: Horace Silver — "Song for My Father".',
  },
  {
    id: 'misty-opening',
    mode: 'major',
    label:
      'Misty Ballad A-Section (Imaj7 - vm7 - I7 - IVmaj7 - iv7 - bVII7 - Imaj7 - vi7 - ii7 - V7)',
    numerals: Array.of('Imaj7', 'vm7', 'I7', 'IVmaj7', 'iv7', 'bVII7', 'Imaj7', 'vi7', 'ii7', 'V7'),
    descriptionRu:
      'Романтическая джазовая баллада Эрролла Гарнера с отклонением в субдоминанту через vm7 – I7, возвратом через «чёрный ход» iv7 – bVII7 и закрывающим оборотом vi7 – ii7 – V7. Примеры: Erroll Garner — «Misty».',
    descriptionEn:
      'Erroll Garner’s romantic jazz ballad tonicizing IV via vm7 – I7, returning via a backdoor iv7 – bVII7 cadence, and closing with vi7 – ii7 – V7. Examples: Erroll Garner — "Misty".',
  },
  {
    id: 'satin-doll-opening',
    mode: 'major',
    label: 'Satin Doll Turnaround (ii7 - V7 - ii7 - V7 - iii7 - VI7 - ii7 - V7 - Imaj7)',
    numerals: Array.of('ii7', 'V7', 'ii7', 'V7', 'iii7', 'VI7', 'ii7', 'V7', 'Imaj7'),
    descriptionRu:
      'Свинговый стандарт Дюка Эллингтона с параллельным сдвигом оборота ii7 – V7 на тон вверх в iii7 – VI7 перед разрешением. Примеры: Duke Ellington — «Satin Doll».',
    descriptionEn:
      'Duke Ellington swing standard shifting ii7 – V7 up a whole step to iii7 – VI7 before resolving home. Examples: Duke Ellington — "Satin Doll".',
  },
  {
    id: 'aint-no-sunshine',
    mode: 'minor',
    label: "Ain't No Sunshine (im7 - vm7 - bVIImaj7 - im7 - iv7 - vm7 - im7)",
    numerals: Array.of('im7', 'vm7', 'bVIImaj7', 'im7', 'iv7', 'vm7', 'im7'),
    descriptionRu:
      'Классика соула Билла Уизерса в натуральном миноре без мажорной доминанты, с мягкими минорными септаккордами на I, IV и V ступенях. Примеры: Bill Withers — «Ain’t No Sunshine».',
    descriptionEn:
      'Bill Withers’ soul classic in natural minor using soft minor 7th chords on degrees i, iv, and v. Examples: Bill Withers — "Ain’t No Sunshine".',
  },
  {
    id: 'just-the-two-of-us',
    mode: 'minor',
    label: 'Just the Two of Us (bVImaj7 - V7 - im7 - bviim7 - bIII7 - bVImaj7 - V7 - im7)',
    numerals: Array.of('bVImaj7', 'V7', 'im7', 'bviim7', 'bIII7', 'bVImaj7', 'V7', 'im7'),
    descriptionRu:
      'Эталонная прогрессия нео-соула и R&B с острым ходом bVImaj7 → V7 → im7 и джазовым оборотом ii–V (bviim7 – bIII7) к шестой ступени. Примеры: Grover Washington Jr. & Bill Withers — «Just the Two of Us».',
    descriptionEn:
      'Signature neo-soul and R&B progression pairing bVImaj7 → V7 → im7 with a jazz ii–V (bviim7 – bIII7) turnaround into bVImaj7. Examples: "Just the Two of Us".',
  },
  {
    id: 'sunny-bobby-hebb',
    mode: 'minor',
    label: 'Sunny Soul Minor (im7 - bviim7 - bIII7 - bVImaj7 - ii7b5 - V7 - im7)',
    numerals: Array.of('im7', 'bviim7', 'bIII7', 'bVImaj7', 'ii7b5', 'V7', 'im7'),
    descriptionRu:
      'Танцевальный соул-стандарт Бобби Хебба, сочетающий светлый выход в bVImaj7 через bviim7 – bIII7 с классическим минорным кадансом iiø7 – V7 – im7. Примеры: Bobby Hebb — «Sunny», Boney M.',
    descriptionEn:
      'Bobby Hebb’s soulful dance standard blending a bright lift into bVImaj7 via bviim7 – bIII7 with a classic minor iiø7 – V7 – im7 cadence. Examples: Bobby Hebb — "Sunny".',
  },
  {
    id: 'isnt-she-lovely',
    mode: 'major',
    label: "Isn't She Lovely (vi7 - II7 - Vsus4 - Imaj7)",
    numerals: Array.of('vi7', 'II7', 'Vsus4', 'Imaj7'),
    descriptionRu:
      'Солнечный соул-поп Стиви Уандера с побочной доминантой II7 (V7/V) и мягким задержанием Vsus4 перед мажорной тоникой. Примеры: Stevie Wonder — «Isn’t She Lovely».',
    descriptionEn:
      'Stevie Wonder’s joyful soul-pop progression using secondary dominant II7 (V7/V) and Vsus4 before resolving to Imaj7. Examples: Stevie Wonder — "Isn’t She Lovely".',
  },
  {
    id: 'whats-going-on',
    mode: 'major',
    label: "What's Going On Soul (Imaj7 - vi7 - ii7 - V7sus4)",
    numerals: Array.of('Imaj7', 'vi7', 'ii7', 'V7sus4'),
    descriptionRu:
      'Бархатистый соул-оборот Марвина Гэя на больших и малых септаккордах с суспендированной доминантой V7sus4. Примеры: Marvin Gaye — «What’s Going On».',
    descriptionEn:
      'Marvin Gaye’s lush soul progression built on seventh chords and a floating V7sus4 dominant. Examples: Marvin Gaye — "What’s Going On".',
  },
  {
    id: 'cantaloupe-island',
    mode: 'minor',
    label: 'Cantaloupe Island Modal Jazz (im7 - bVImaj7 - iim7 - im7)',
    numerals: Array.of('im7', 'bVImaj7', 'iim7', 'im7'),
    descriptionRu:
      'Знаменитый джаз-фанк грув Херби Хэнкока, совмещающий эолийскую VI ступень (bVImaj7) и дорийский минорный септаккорд iim7. Примеры: Herbie Hancock — «Cantaloupe Island», Us3 — «Cantaloop».',
    descriptionEn:
      'Herbie Hancock’s iconic jazz-funk groove combining Aeolian bVImaj7 with Dorian iim7. Examples: Herbie Hancock — "Cantaloupe Island".',
  },
  {
    id: 'get-lucky-daft-punk',
    mode: 'minor',
    label: 'Get Lucky Dorian Loop (im7 - bIIImaj7 - vm7 - IV)',
    numerals: Array.of('im7', 'bIIImaj7', 'vm7', 'IV'),
    descriptionRu:
      'Диско-фанк прогрессия в дорийском ладу с характерным светлым мажорным аккордом на IV ступени в конце квадрата. Примеры: Daft Punk — «Get Lucky».',
    descriptionEn:
      'Dorian disco-funk progression resolved by a bright major IV chord at the end of each 4-bar loop. Examples: Daft Punk — "Get Lucky".',
  },
  {
    id: 'billie-jean-vamp',
    mode: 'minor',
    label: 'Dorian Stepwise Groove (im7 - iim7 - bIIImaj7 - iim7)',
    numerals: Array.of('im7', 'iim7', 'bIIImaj7', 'iim7'),
    descriptionRu:
      'Пульсирующий дорийский маятник из трёх соседних ступеней (F#m7 – G#m7 – Amaj7 – G#m7 в фа-диез миноре). Примеры: Michael Jackson — «Billie Jean».',
    descriptionEn:
      'Pulsing Dorian pendulum rocking across three adjacent scale degrees (F#m7 – G#m7 – Amaj7 – G#m7 in F# minor). Examples: Michael Jackson — "Billie Jean".',
  },
  {
    id: 'rolling-in-the-deep',
    mode: 'minor',
    label: 'Rolling in the Deep Verse (i - V - bVII - V - bVII - i)',
    numerals: Array.of('i', 'V', 'bVII', 'V', 'bVII', 'i'),
    descriptionRu:
      'Напряжённый поп-соул куплет Адель с чередованием гармонической доминанты V и натуральной bVII ступени. Примеры: Adele — «Rolling in the Deep».',
    descriptionEn:
      'Adele’s driving pop-soul verse alternating between harmonic dominant V and natural-minor bVII. Examples: Adele — "Rolling in the Deep".',
  },
  {
    id: 'shape-of-you-loop',
    mode: 'minor',
    label: 'Tropical Pop Minor Loop (im - iv - bVI - bVII)',
    numerals: Array.of('im', 'iv', 'bVI', 'bVII'),
    descriptionRu:
      'Современный танцевальный поп-луп в натуральном миноре (C#m – F#m – A – B), построенный без вводного тона для ровного грува. Примеры: Ed Sheeran — «Shape of You».',
    descriptionEn:
      'Modern dance-pop loop in natural minor (C#m – F#m – A – B) avoiding a leading tone for a continuous groove. Examples: Ed Sheeran — "Shape of You".',
  },
  {
    id: 'blinding-lights-synth',
    mode: 'minor',
    label: 'Synthwave Dorian Loop (im - vm - bVII - IV)',
    numerals: Array.of('im', 'vm', 'bVII', 'IV'),
    descriptionRu:
      'Ретро-синтивейв прогрессия в дорийском миноре (Fm – Cm – Eb – Bb), сочетающая ностальгию 80-х и энергию современного попа. Примеры: The Weeknd — «Blinding Lights».',
    descriptionEn:
      'Retro synthwave progression in Dorian minor (Fm – Cm – Eb – Bb) blending 1980s nostalgia with modern pop energy. Examples: The Weeknd — "Blinding Lights".',
  },
  {
    id: 'viva-la-vida',
    mode: 'major',
    label: 'Baroque Pop Axis (IV - V - I - vi)',
    numerals: Array.of('IV', 'V', 'I', 'vi'),
    descriptionRu:
      'Воодушевляющая прогрессия с разрешением через середину фразы (Db – Eb – Ab – Fm в ля-бемоль мажоре). Примеры: Coldplay — «Viva La Vida».',
    descriptionEn:
      'Soaring progression resolving mid-phrase (Db – Eb – Ab – Fm in Ab major). Examples: Coldplay — "Viva La Vida".',
  },
  {
    id: 'fast-car-tracy',
    mode: 'major',
    label: 'Fast Car Acoustic Loop (IV - I - vi - V)',
    numerals: Array.of('IV', 'I', 'vi', 'V'),
    descriptionRu:
      'Знаменитый акустический перебор Трейси Чепмен с открытым стартом на субдоминанте (C – G – Em – D в соль мажоре). Примеры: Tracy Chapman — «Fast Car».',
    descriptionEn:
      'Tracy Chapman’s iconic acoustic fingerpicking loop opening on the subdominant (C – G – Em – D in G major). Examples: Tracy Chapman — "Fast Car".',
  },
  {
    id: 'scarborough-fair',
    mode: 'minor',
    label: 'Scarborough Fair Dorian (i - bVII - i - bIII - i - IV - i)',
    numerals: Array.of('i', 'bVII', 'i', 'bIII', 'i', 'IV', 'i'),
    descriptionRu:
      'Традиционная английская баллада в чистом дорийском ладу с характерной мажорной IV ступенью в конце строфы. Примеры: Simon & Garfunkel — «Scarborough Fair».',
    descriptionEn:
      'Traditional English ballad in pure Dorian mode highlighted by a bright major IV chord at the cadence. Examples: Simon & Garfunkel — "Scarborough Fair".',
  },
  {
    id: 'tears-in-heaven-verse',
    mode: 'major',
    label: 'Tears in Heaven Acoustic (I - V/VII - vi - IV - I/III - V7 - I)',
    numerals: Array.of('I', 'V/VII', 'vi', 'IV', 'I/III', 'V7', 'I'),
    descriptionRu:
      'Лирическая фингерстайл-баллада Эрика Клэптона с плавным басом в обращениях I → V/VII → vi и IV → I/III → V7 → I. Примеры: Eric Clapton — «Tears in Heaven».',
    descriptionEn:
      'Eric Clapton’s lyrical fingerstyle ballad using smooth bass inversions I → V/VII → vi and IV → I/III → V7 → I. Examples: Eric Clapton — "Tears in Heaven".',
  },
  {
    id: 'dust-in-the-wind',
    mode: 'major',
    label: 'Fingerstyle Folk Descent (I - V/VII - vi - V - IV - I/III - ii7 - V)',
    numerals: Array.of('I', 'V/VII', 'vi', 'V', 'IV', 'I/III', 'ii7', 'V'),
    descriptionRu:
      'Образцовая акустическая секвенция с непрерывным нисходящим движением баса от I к V ступени. Примеры: Kansas — «Dust in the Wind».',
    descriptionEn:
      'Exemplary acoustic fingerstyle sequence with a continuous descending bassline from I down to V. Examples: Kansas — "Dust in the Wind".',
  },
  {
    id: 'blackbird-walkup',
    mode: 'major',
    label: 'Acoustic Bass Walkup (I - ii7 - I/III - IV - #ivdim7 - V - I)',
    numerals: Array.of('I', 'ii7', 'I/III', 'IV', '#ivdim7', 'V', 'I'),
    descriptionRu:
      'Восходящий диатоническо-хроматический ход в басу (1 → 2 → 3 → 4 → ♯4 → 5 → 1) с проходящим уменьшённым септаккордом #ivdim7 перед доминантой. Стили: фолк, госпел, акустический поп.',
    descriptionEn:
      'Ascending diatonic-chromatic bass walkup (1 → 2 → 3 → 4 → ♯4 → 5 → 1) featuring a passing diminished 7th chord (#ivdim7) into the dominant. Styles: folk, gospel, acoustic pop.',
  },
  {
    id: 'minor-line-cliche',
    mode: 'minor',
    label: 'Minor Line Cliché (i - im(maj7) - im7 - IV7)',
    numerals: Array.of('i', 'im(maj7)', 'im7', 'IV7'),
    descriptionRu:
      'Знаменитое минорное «линейное клише» с хроматическим спуском от октавы к большой и малой септиме и выходом в дорийскую IV7 (Am – Am(maj7) – Am7 – D7). Примеры: Led Zeppelin — «Stairway to Heaven», Rodgers & Hart — «My Funny Valentine».',
    descriptionEn:
      'Classic minor "line cliché" descending chromatically from 8 → 7 → ♭7 into Dorian IV7 (Am – Am(maj7) – Am7 – D7). Examples: Led Zeppelin — "Stairway to Heaven", "My Funny Valentine".',
  },
  {
    id: 'gospel-walkup',
    mode: 'major',
    label: 'Gospel / Soul Walkup (I - I/III - IV - #ivdim7 - I/V - V7 - I)',
    numerals: Array.of('I', 'I/III', 'IV', '#ivdim7', 'I/V', 'V7', 'I'),
    descriptionRu:
      'Канонический госпел-оборот с восходящим басом (1 → 3 → 4 → ♯4 → 5 → 1) через обращение I/III и проходящий уменьшённый септаккорд #ivdim7. Стили: госпел, соул, блюз, кантри.',
    descriptionEn:
      'Canonical gospel progression with an ascending bassline (1 → 3 → 4 → ♯4 → 5 → 1) passing through I/III and #ivdim7. Styles: gospel, soul, blues, country.',
  },
  {
    id: 'minor-plagal-6',
    mode: 'major',
    label: 'Nostalgic Borrowed iv6 Cadence (I - Imaj7 - IV - iv6 - I)',
    numerals: Array.of('I', 'Imaj7', 'IV', 'iv6', 'I'),
    descriptionRu:
      'Тёплая кинематографическая каденция с минорным секстаккордом на IV ступени (iv6), придающим разрешению ностальгический оттенок. Стили: джазовые баллады, саундтреки.',
    descriptionEn:
      'Warm cinematic cadence using a minor 6th chord on degree iv (iv6) for a nostalgic resolution. Styles: jazz ballads, film scores.',
  },
  {
    id: 'cinematic-mediant',
    mode: 'major',
    label: 'Cinematic Chromatic Mediant (I - bIII - bVI - V)',
    numerals: Array.of('I', 'bIII', 'bVI', 'V'),
    descriptionRu:
      'Эффектный сдвиг по малым терциям через хроматические медианты bIII и bVI с разрешением в доминанту V (C – Eb – Ab – G). Стили: эпическая киномузыка, прогрессив-рок.',
    descriptionEn:
      'Dramatic minor-third shift through chromatic mediants bIII and bVI resolving to dominant V (C – Eb – Ab – G). Styles: epic film scores, prog-rock.',
  },
  {
    id: 'dark-minor-mediant',
    mode: 'minor',
    label: 'Dark Sci-Fi Minor Mediant (i - bvi - iv - V7)',
    numerals: Array.of('i', 'bvi', 'iv', 'V7'),
    descriptionRu:
      'Мрачный кинематографический сдвиг из минорной тоники в минорную bvi ступень на большую терцию вниз (Cm – Abm – Fm – G7), создающий ощущение тайны и космоса. Стили: саундтреки фантастики.',
    descriptionEn:
      'Dark cinematic shift from minor tonic to minor bvi a major third below (Cm – Abm – Fm – G7), evoking mystery and sci-fi drama. Styles: film scores.',
  },
  {
    id: 'interstellar-ostinato',
    mode: 'minor',
    label: 'Minimalist Film Ostinato (bVI - V7 - i - bIII)',
    numerals: Array.of('bVI', 'V7', 'i', 'bIII'),
    descriptionRu:
      'Эмоциональное кинематографическое остинато с началом на напряжённой VI ступени и разрешением через доминанту в минорную тонику (F – E7 – Am – C). Примеры: Hans Zimmer — «Interstellar» (вариации).',
    descriptionEn:
      'Emotional minimalist film ostinato opening on bVI and resolving via V7 into minor i (F – E7 – Am – C). Styles: modern orchestral film scores.',
  },
  {
    id: 'game-of-thrones-shift',
    mode: 'minor',
    label: 'Modal Minor-Major Shift (i - bVI - bVII - I)',
    numerals: Array.of('i', 'bVI', 'bVII', 'I'),
    descriptionRu:
      'Героический переход из минорной темы в одноимённый светлый мажор в конце периода (Cm – Ab – Bb – C). Примеры: Ramin Djawadi — «Game of Thrones» (тема титров).',
    descriptionEn:
      'Heroic shift from a minor theme into the parallel major tonic at the cadence (Cm – Ab – Bb – C). Examples: Ramin Djawadi — "Game of Thrones".',
  },
  {
    id: 'zelda-lydian-fanfare',
    mode: 'major',
    label: 'Heroic Lydian Fanfare (I - II - bVII - I)',
    numerals: Array.of('I', 'II', 'bVII', 'I'),
    descriptionRu:
      'Яркая приключенческая фанфара, объединяющая лидийскую II ступень и миксолидийскую bVII ступень (C – D – Bb – C). Примеры: Koji Kondo — «The Legend of Zelda» (основная тема).',
    descriptionEn:
      'Bright adventure fanfare combining Lydian II with Mixolydian bVII (C – D – Bb – C). Examples: Koji Kondo — "The Legend of Zelda".',
  },
  {
    id: 'kino-zvezda-cycle',
    mode: 'minor',
    label: 'Acoustic Rock Minor (i - bIII - bVII - iv)',
    numerals: Array.of('i', 'bIII', 'bVII', 'iv'),
    descriptionRu:
      'Классическая акустическая минорная последовательность русского рока с выходом в минорную субдоминанту в конце квадрата (Am – C – G – Dm). Примеры: Кино — «Звезда по имени Солнце».',
    descriptionEn:
      'Classic acoustic minor rock progression ending on the minor subdominant iv (Am – C – G – Dm). Examples: Kino — "Zvezda po imeni Solntse".',
  },
  {
    id: 'kino-pachka-loop',
    mode: 'minor',
    label: 'Aeolian Acoustic Loop (i - bVI - bVII - i)',
    numerals: Array.of('i', 'bVI', 'bVII', 'i'),
    descriptionRu:
      'Лаконичный четырёхтактовый эолийский оборот (Em – C – D – Em), популярный в акустическом роке и авторской песне. Примеры: Кино — «Пачка сигарет».',
    descriptionEn:
      'Concise four-bar Aeolian loop (Em – C – D – Em) widely used in acoustic rock and singer-songwriter music. Examples: Kino — "Pachka Sigaret".',
  },
);
