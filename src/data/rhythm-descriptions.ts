const STRUM_DESCRIPTIONS: Record<string, { ru: string; en: string }> = {
  island: {
    ru: 'Классический островной бой (D - D U - U D U): главный универсальный рисунок для укулеле, создающий солнечное синкопированное покачивание.',
    en: 'Classic Island / Calypso strum (D - D U - U D U): the signature upbeat ukulele groove.',
  },
  'post-punk-groove': {
    ru: 'Драйвовый пост-панк и инди-грув с акцентированным щелчком ладонью (Chuck) на 3-й доле такта.',
    en: 'Driving post-punk & indie groove with a sharp palm-mute chuck on beat 3.',
  },
  'eight-beat-ballad': {
    ru: 'Широкий восьмидольный балладный бой с акцентами на 1, 3 и 5 долях для медленных лирических песен.',
    en: 'Expansive 8-beat ballad pattern accented on beats 1, 3, and 5 for slow lyrical songs.',
  },
  'eight-beat-syncopated': {
    ru: 'Синкопированный восьмидольный рисунок с двойной волной вверх-вниз во второй половине такта.',
    en: 'Syncopated 8-beat groove featuring a double up-down wave in the second half.',
  },
  'eight-beat-chuck': {
    ru: 'Ритмичный восьмидольный грув с двумя чёткими перкуссионными щелчками (Chuck), имитирующими малый барабан.',
    en: 'Percussive 8-beat groove with two crisp snare-like palm chucks.',
  },
  'four-beat-pop': {
    ru: 'Прямой четырёхдольный поп-бой с акцентом щелчка на 2-ю и 4-ю доли (backbeat).',
    en: 'Straight 4-beat pop strum placing crisp backbeat chucks on beats 2 and 4.',
  },
  'marching-folk': {
    ru: 'Отрывистый маршевый фолк-ритм с синкопированным подхватом вверх между щелчками.',
    en: 'Crisp marching folk beat with upbeat lifts between percussive chucks.',
  },
  'hawaiian-fan': {
    ru: 'Гавайский тройной веер (≋): быстрый перекат пальцами вниз-вниз-вверх на сильной доле с островным продолжением.',
    en: 'Hawaiian Triple Fan (≋): rapid downward-downward-upward finger roll on beat 1.',
  },
  'formby-split': {
    ru: 'Знаменитый «Split Stroke» Джорджа Формби: виртуозное чередование веера, удара вверх и глушения левой рукой.',
    en: 'George Formby’s signature Split Stroke alternating fan rolls, upstrokes, and left-hand mutes.',
  },
  'hawaiian-vamp': {
    ru: 'Традиционный гавайский концовочный оборот (vamp) с медленным перекатом (⤸) и веерным акцентом (≋).',
    en: 'Traditional Hawaiian turnaround vamp pairing a slow harp roll (⤸) with a triple fan (≋).',
  },
  'rumba-flamenca': {
    ru: 'Румба-фламенко: открывается эффектным расгеадо четырьмя пальцами (⇶) с последующим танцевальным грувом.',
    en: 'Rumba Flamenca groove opening with a 4-finger Spanish rasgueado (⇶) and percussive backbeat.',
  },
  'spanish-malaguena': {
    ru: 'Испанская малагенья: два мощных веерных расгеадо (⇶) на сильных долях такта с плавными связками.',
    en: 'Spanish Malagueña pattern pairing two dramatic rasgueado rolls (⇶) with down-up connectors.',
  },
  'flamenco-compas': {
    ru: 'Фламенко-компас: сочетание расгеадо (⇶), щелчка по струнам и стука костяшкой по деке (●).',
    en: 'Flamenco compás groove combining rasgueado (⇶), chucks, and wooden body thumps (●).',
  },
  'sevillanas-3': {
    ru: 'Испанский танцевальный размер 3/4 (Севильянас) с ярким расгеадо на первой доле вальсового такта.',
    en: 'Spanish Sevillanas in 3/4 time anchored by a crisp rasgueado roll on beat 1.',
  },
  'pop-4': {
    ru: 'Базовый поп-стандарт восьмыми долями (D - D U D U D U) с акцентами на 1-ю и 3-ю доли.',
    en: 'Standard eighth-note pop strum (D - D U D U D U) accented on beats 1 and 3.',
  },
  'pop-chuck': {
    ru: 'Лёгкий поп-бой с воздушной паузой в середине такта и двумя перкуссионными щелчками.',
    en: 'Breezy pop strum with a mid-bar syncopated lift and two crisp palm chucks.',
  },
  'funk-rake': {
    ru: 'Фанковый чёс с глушением струн левой рукой (✕) и акцентированным щелчком (Chuck).',
    en: 'Tight funk groove combining left-hand dead-note mutes (✕) with right-hand chucks.',
  },
  'percussive-island': {
    ru: 'Перкуссионный островной бой: начинается со стука по деке (●) и дополняется щелчком на 3-й доле.',
    en: 'Percussive island strum opening with a body thump (●) plus a snare-like chuck on beat 3.',
  },
  'folk-boom-chick': {
    ru: 'Кантри/фолк «Бум-Чик»: чередование гулкого удара по деке (●) на сильных долях и лёгкого чёса на слабых.',
    en: 'Country/folk Boom-Chick alternating deep body thumps (●) on downbeats with crisp down-up strums.',
  },
  'reggae-skank': {
    ru: 'Классический регги-сканк: отрывистые акценты строго на слабые доли («и») при паузах на сильных.',
    en: 'Classic reggae off-beat skank placing sharp chucks strictly on the "and" upbeats.',
  },
  'reggae-thump-skank': {
    ru: 'Корневой регги-грув: глубокий удар по корпусу (●) на 1-й и 3-й долях в паре со сканком на 2-й и 4-й.',
    en: 'Roots reggae groove pairing deep body thumps (●) on 1 and 3 with crisp skanks on 2 and 4.',
  },
  'reggae-drop': {
    ru: 'Регги One-Drop: тяжёлый акцент на первой и третьей долях с синкопированным подхватом вверх.',
    en: 'One-Drop reggae feel combining body thump, chuck, and a syncopated upbeat lift.',
  },
  'reggae-roots-groove': {
    ru: 'Подвижный рутс-регги с двойным отскоком вверх после каждого перкуссионного щелчка.',
    en: 'Rolling roots reggae groove adding an upbeat bounce after every chuck.',
  },
  'bossa-nova': {
    ru: 'Бразильская босса-нова: мягкая синкопа со стуком по деке на 1-й и 4-й долях.',
    en: 'Brazilian Bossa Nova syncopation anchored by body thumps on beats 1 and 4.',
  },
  'samba-groove': {
    ru: 'Бразильская самба (Батида): быстрый танцевальный грув со стуком по деке, щелчком и пульсацией вверх.',
    en: 'Brazilian Samba Batida blending body thumps, chucks, and continuous upbeat motion.',
  },
  bolero: {
    ru: 'Латиноамериканское болеро: романтичный, размеренный ритм с басовым акцентом на первой доле.',
    en: 'Romantic Latin Bolero rhythm with a warm body-thump bass pulse.',
  },
  'shuffle-blues': {
    ru: 'Блюзовый шаффл с глушением струн левой рукой (✕), создающий свингующую триольную пульсацию.',
    en: 'Blues shuffle using left-hand dead-note mutes (✕) to create a swinging triplet feel.',
  },
  'swing-jazz': {
    ru: 'Джазовый аккомпанемент «четыре четверти в такт» (Four-to-the-Bar) с акцентами на 2-ю и 4-ю доли.',
    en: 'Swing jazz Four-to-the-Bar comping with crisp backbeat accents on beats 2 and 4.',
  },
  'country-train': {
    ru: 'Быстрый кантри-ритм «поезд» (Train Beat) с непрерывной пульсацией и акцентами малого барабана.',
    en: 'Driving Country Train Beat with relentless eighth-note momentum and snare-like chucks.',
  },
  'ballad-harp-roll': {
    ru: 'Джазовая баллада с широкими арпеджированными перекатами большого пальца (⤸) для лирических стандартов.',
    en: 'Lush jazz ballad pattern built around slow thumb harp rolls (⤸) for expressive standards.',
  },
  'syncopated-indie': {
    ru: 'Синкопированный инди-поп рисунок с глушением левой рукой и воздушной паузой в центре такта.',
    en: 'Syncopated indie-pop groove featuring a left-hand mute and mid-bar upbeat lift.',
  },
  'punk-downstrokes': {
    ru: 'Плотный панк- и поп-рок чёс ровными восьмыми ударами исключительно вниз (Downstrokes).',
    en: 'High-energy punk/rock driving eighth-note downstrokes with strong accents.',
  },
  'quarter-downs': {
    ru: 'Базовый четвертной бой (4 удара вниз на такт) для отработки чистой смены аккордов и вступлений.',
    en: 'Clean quarter-note downstrokes (4 per bar) for practicing chord changes and sparse intros.',
  },
  'waltz-3': {
    ru: 'Классический вальс 3/4: плавный перекат (⤸) на раз и две лёгкие доли на два-три.',
    en: 'Classic 3/4 waltz opening with a warm thumb roll (⤸) on beat 1 followed by light 2–3 pulses.',
  },
  'folk-waltz-3': {
    ru: 'Перкуссионный фолк-вальс 3/4 со стуком по деке на 1-й доле и щелчком на 2-й.',
    en: 'Percussive folk waltz in 3/4 pairing a beat-1 body thump with a beat-2 chuck.',
  },
  'ballad-6-8': {
    ru: 'Балладный размер 6/8 (две триольные группы по 3 восьмые) с акцентами на 1-й и 4-й долях.',
    en: 'Compound 6/8 ballad feel accented on beats 1 and 4 — classic for slow blues and ballads.',
  },
};

const PICK_DESCRIPTIONS: Record<string, { ru: string; en: string }> = {
  'pick-forward': {
    ru: 'Прямое восходящее арпеджио (4 → 3 → 2 → 1): плавный перебор от 4-й струны к 1-й. Универсален для баллад.',
    en: 'Forward roll arpeggio (4 → 3 → 2 → 1): smooth cascading pattern ideal for ballads.',
  },
  'pick-backward': {
    ru: 'Обратное нисходящее арпеджио (1 → 2 → 3 → 4): начинается с самой высокой 1-й струны и спускается к 4-й.',
    en: 'Backward roll arpeggio (1 → 2 → 3 → 4): starts on the bright top string and cascades downward.',
  },
  'pick-travis': {
    ru: 'Трэвис-пикинг с одновременным щипком крайних струн [4+1] на первой доле и чередующимся басом.',
    en: 'Travis-style fingerpicking opening with an outer-string pinch [4+1] and alternating bass.',
  },
  'pick-alt-bass': {
    ru: 'Перебор с чередующимся басом и двойными щипками [3+1] и [4+2], создающий объёмное двухголосие.',
    en: 'Alternating-bass fingerpicking combining [3+1] and [4+2] pinches for rich two-voice texture.',
  },
  'pick-wave': {
    ru: 'Волнообразное арпеджио (4-3-2-1-2-3-2-1): плавно поднимается к 1-й струне и мягко переливается наверху.',
    en: 'Arpeggio wave (4-3-2-1-2-3-2-1) rising to the 1st string and shimmering smoothly across the top.',
  },
  'pick-pima-classic': {
    ru: 'Классическая гитарная аппликатура P-I-M-A с полифоническими щипками в начале каждой половины такта.',
    en: 'Classical P-I-M-A fingerstyle pattern anchored by harmonic pinches on beats 1 and 3.',
  },
  'pick-folk-bounce': {
    ru: 'Подвижный фолк-перебор с синкопированными щипками [3+1] и [3+2], придающий мелодии танцевальную лёгкость.',
    en: 'Lively folk fingerpicking pattern using [3+1] and [3+2] pinches for a buoyant acoustic bounce.',
  },
  'pick-ballad-8': {
    ru: 'Лирический балладный перебор с одновременным щипком двух нижних струн [2+1] на 2-й и 4-й долях.',
    en: 'Lyrical ballad fingerpicking pairing bass notes with double-stop [2+1] pinches on beats 2 and 4.',
  },
  'pick-waltz-3': {
    ru: 'Вальсовый перебор 3/4 («бас — аккорд — аккорд»): одиночная струна на раз и двойной щипок [2+1] на два и три.',
    en: '3/4 waltz fingerpicking ("bass – pinch – pinch") with alternating bass notes on beat 1.',
  },
  'pick-compound-6-8': {
    ru: 'Романтический перебор в размере 6/8 с мягкими щипками [3+1] и [4+2] на сильных долях.',
    en: 'Romantic 6/8 compound fingerpicking anchored by [3+1] and [4+2] pinches on strong beats.',
  },
  'pinch-classical-triad': {
    ru: 'Аккордовые щипки триолями ([3+2+1]) в сочетании с 4-й струной — звучит как камерный ансамбль.',
    en: 'Three-string chord pinches ([3+2+1]) alternating with the 4th string for a chamber-ensemble feel.',
  },
  'combo-spanish-rasgueado-pinch': {
    ru: 'Комбо фламенко: открывается эффектным расгеадо (⇶), переходит в перебор и фиксируется глушением (✕).',
    en: 'Flamenco hybrid pattern opening with a rasgueado (⇶), flowing into fingerpicking and a mute (✕).',
  },
  'combo-hawaiian-roll-pinch': {
    ru: 'Гавайский гибрид: медленный перекат большим пальцем (⤸) плавно перетекает в мелодичный перебор.',
    en: 'Hawaiian hybrid pattern blending a slow harp roll (⤸) into melodic pinched arpeggios.',
  },
  'combo-jazz-chord-melody': {
    ru: 'Джазовый стиль Chord-Melody: сочетает перекат (⤸), плотные аккордовые щипки [3+2+1] и паузы.',
    en: 'Jazz Chord-Melody hybrid combining harp rolls (⤸), 3-note chord pinches, and crisp mutes.',
  },
  'combo-pluck-strum-chuck': {
    ru: 'Популярный фингерстайл-грув «Щипок — Щипок — Щелчок — Вверх» (Pluck-Chuck): объединяет перебор и ударный бит.',
    en: 'Popular Pluck-Chuck fingerstyle groove combining string plucks with a snare-like chuck and upstroke.',
  },
  'combo-travis-slap': {
    ru: 'Трэвис-пикинг с перкуссионным слэпом (Chuck) на 2-й и 4-й долях — звучит как полноценная соло-аранжировка.',
    en: 'Travis picking spiced up with percussive chucks on beats 2 and 4 for a full solo-arrangement feel.',
  },
  'combo-folk-brush': {
    ru: 'Фолк-комбо «Щипок и чёс»: чередует точечные щипки на сильных долях с мягким боем вниз-вверх на слабых.',
    en: 'Folk Pinch & Brush alternating precise pinches on strong beats with soft down-up strums.',
  },
  'combo-funk-pluck-rake': {
    ru: 'Фанковый гибрид с щипками, глушением левой рукой (✕) и акцентированным ударом по деке (●).',
    en: 'Funky fingerstyle hybrid combining pinches, dead-note mutes (✕), and a body thump (●).',
  },
  'combo-bossa-hybrid': {
    ru: 'Фингерстайл босса-нова: трёхструнные щипки [4+2+1] в сочетании с басовым стуком по корпусу (●).',
    en: 'Fingerstyle Bossa Nova pairing 3-string pinches [4+2+1] with body thumps (●) and chucks.',
  },
  'combo-percussive-groove': {
    ru: 'Перкуссионный фингерстайл-грув: удар по деке (●) → аккордовый щипок [3+2+1] → щелчок → удар вверх.',
    en: 'Percussive fingerstyle groove: body thump (●) → 3-string pinch [3+2+1] → chuck → upstroke.',
  },
};

/**
 * Возвращает достоверное описание встроенного рисунка боя или перебора для всплывающей подсказки.
 */
export function getRhythmPatternTooltip(
  patternId: string,
  mode: 'strum' | 'pick',
  locale: 'ru' | 'en',
): string | undefined {
  const dict = mode === 'strum' ? STRUM_DESCRIPTIONS : PICK_DESCRIPTIONS;
  const entry = dict[patternId];
  if (!entry) return undefined;
  return locale === 'ru' ? entry.ru : entry.en;
}
