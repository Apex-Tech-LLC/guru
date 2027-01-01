// Each language supplies calendar values (weekdays, months, relative, spans), clock values (parts, units, numbers,
// halves, meals), and word groups (syntax, with, and, places, verbs, repeats, counts, names, roles).
// Missing syntax groups are empty. Syntax tags name a grammatical position.
// Names lists everyday words needing a person context; roles maps phrases to stored roles.
// Numeric syntax tags keep repeated metadata out of the phone bundle.
export const fold = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
export const nonHours = 101
export const possessiveSuffix = 100
export const clockOnlyMarkers = 0
export const compactHour = 1
export const shortMinute = 2
export const bareTomorrow = 3
export const pluralSuffix = 4
export const dateMarkers = 5
export const clockMarkers = 6
export const clockUnits = 7
export const halfSuffix = 8
export const rangeStart = 9
export const rangeJoin = 10
export const rangeEnd = 11
export const delayBefore = 12
export const delayAfter = 13
export const every = 14
export const partBeforeDay = 15
export const monthEnd = 16
export const weekFrom = 17
export const nextWeekSuffix = 18
export const localPlace = 19
export const beforeLunch = 20
export const afterLunch = 21
export const beforeWork = 22
export const afterWork = 23
export const article = 24
export const next = 25
export const last = 26
export const current = 27
export const of = 28
export const fromNow = 29
export const ordinal = 30
export const inWords = 31
export const on = 32
export const forWords = 33
export const to = 34
export const numberArticles = 35
export const andHalf = 36
export const half = 37
export const quarter = 38
export const past = 39
export const untilHour = 40
export const now = 41
export const allDay = 42
export const clockSuffix = 43
export const am = 44
export const pm = 45
export const dottedMinute = 46
export const noon = 47
export const midnight = 48
export const workEnd = 49
export const halfHour = 50
export const minusMinutes = 51
export const datePrefix = 52
export const partPrefix = 53
export const todayPart = 54
export const daySuffix = 55
export const coming = 56
export const nextMonth = 57
export const everyMonth = 58
export const weekEnd = 59
export const dateDay = 60
export const rangeDay = 61
export const between = 62
export const by = 63
export const before = 64
export const queryCurrent = 65
export const spanUnit = 66
export const nextCount = 67
export const onlinePlace = 68
export const room = 69
export const generalPlace = 70
export const simplePlace = 71
export const placeTail = 72
export const noPlace = 73
export const street = 74
export const online = 75
export const placeStop = 76
export const nameBlock = 77
export const pronoun = 78
export const nameAfter = 79
export const namePrompt = 80
export const nameVerb = 81
export const nameThinking = 82
export const noUnknown = 83
export const address = 84
export const parents = 85
export const celebration = 86
export const join = 87
export const repeatKeep = 88
export const lunar = 89
export const lunarPrefix = 90
export const lunarMonth = 91
export const lunarDay = 92
export const lunarStart = 93
export type Syntax =
  | typeof nonHours
  | typeof possessiveSuffix
  | typeof clockOnlyMarkers
  | typeof compactHour
  | typeof shortMinute
  | typeof bareTomorrow
  | typeof pluralSuffix
  | typeof dateMarkers
  | typeof clockMarkers
  | typeof clockUnits
  | typeof halfSuffix
  | typeof rangeStart
  | typeof rangeJoin
  | typeof rangeEnd
  | typeof delayBefore
  | typeof delayAfter
  | typeof every
  | typeof partBeforeDay
  | typeof monthEnd
  | typeof weekFrom
  | typeof nextWeekSuffix
  | typeof localPlace
  | typeof beforeLunch
  | typeof afterLunch
  | typeof beforeWork
  | typeof afterWork
  | typeof article
  | typeof next
  | typeof last
  | typeof current
  | typeof of
  | typeof fromNow
  | typeof ordinal
  | typeof inWords
  | typeof on
  | typeof forWords
  | typeof to
  | typeof numberArticles
  | typeof andHalf
  | typeof half
  | typeof quarter
  | typeof past
  | typeof untilHour
  | typeof now
  | typeof allDay
  | typeof clockSuffix
  | typeof am
  | typeof pm
  | typeof dottedMinute
  | typeof noon
  | typeof midnight
  | typeof workEnd
  | typeof halfHour
  | typeof minusMinutes
  | typeof datePrefix
  | typeof partPrefix
  | typeof todayPart
  | typeof daySuffix
  | typeof coming
  | typeof nextMonth
  | typeof everyMonth
  | typeof weekEnd
  | typeof dateDay
  | typeof rangeDay
  | typeof between
  | typeof by
  | typeof before
  | typeof queryCurrent
  | typeof spanUnit
  | typeof nextCount
  | typeof onlinePlace
  | typeof room
  | typeof generalPlace
  | typeof simplePlace
  | typeof placeTail
  | typeof noPlace
  | typeof street
  | typeof online
  | typeof placeStop
  | typeof nameBlock
  | typeof pronoun
  | typeof nameAfter
  | typeof namePrompt
  | typeof nameVerb
  | typeof nameThinking
  | typeof noUnknown
  | typeof address
  | typeof parents
  | typeof celebration
  | typeof join
  | typeof repeatKeep
  | typeof lunar
  | typeof lunarPrefix
  | typeof lunarMonth
  | typeof lunarDay
  | typeof lunarStart
type Table = {
  syntax: Partial<Record<Syntax, string[]>>
  suffixDays: Record<string, number>
  clockH: boolean
  dayFirst: boolean
  weekdays: Record<string, number>
  months: Record<string, number>
  relative: Record<string, number>
  parts: Record<string, 'morning' | 'midday' | 'afternoon' | 'evening'>
  units: Record<string, number>
  numbers: Record<string, number>
  with: string[]
  and: string[]
  places: string[]
  verbs: string[]
  repeats: Record<string, string>
  halves: Record<string, number>
  counts: string[]
  meals: Record<string, [number, number]>
  spans: Record<string, string>
  spanUnits: Record<string, 'week' | 'month' | 'year'>
  lunarMonths: Record<string, number>
  markers: string[]
  names: string[]
  roles: Record<string, string>
}
const aliases = <T>(groups: Record<string, T>): Record<string, T> =>
  Object.fromEntries(
    Object.entries(groups).flatMap(([keys, value]) => keys.split('|').map((key) => [key, value])),
  )
const list = (words: string): string[] => words.split('|')
export const english: Table = {
  syntax: {
    [nonHours]: list('a|an|first|second|third|fourth|half|quarter'),
    [possessiveSuffix]: list("'s|’s"),
    [clockOnlyMarkers]: list('at|@|around'),
    [compactHour]: ['h'],
    [shortMinute]: ['m'],
    [pluralSuffix]: ['s'],
    [dateMarkers]: list('on|in|by|before|for'),
    [clockMarkers]: list('at|@|around|by|before'),
    [clockUnits]: ['h'],
    [rangeStart]: list('from|between'),
    [rangeJoin]: list('-|–|—|to|until|till|and'),
    [rangeEnd]: list('until|till'),
    [delayBefore]: ['in'],
    [every]: ['every'],
    [monthEnd]: list('end of the month|the last day of the month'),
    [weekFrom]: ['a week from'],
    [nextWeekSuffix]: ['next week'],
    [beforeLunch]: ['before lunch'],
    [afterLunch]: ['after lunch'],
    [beforeWork]: ['before work'],
    [afterWork]: ['after work'],
    [article]: ['the'],
    [next]: ['next'],
    [last]: ['last'],
    [current]: ['this'],
    [of]: ['of'],
    [fromNow]: ['from now'],
    [ordinal]: list('st|nd|rd|th'),
    [inWords]: ['in'],
    [forWords]: ['for'],
    [to]: ['to'],
    [numberArticles]: list('a|an'),
    [andHalf]: ['and a half'],
    [half]: ['half'],
    [quarter]: ['quarter'],
    [past]: ['past'],
    [untilHour]: ['to'],
    [now]: ['now'],
    [allDay]: ['all day'],
    [clockSuffix]: list("o'clock|ish"),
    [am]: list('am|a'),
    [pm]: list('pm|p'),
    [dottedMinute]: ['m'],
    [noon]: ['noon'],
    [midnight]: ['midnight'],
    [workEnd]: list('eod|cob|end of day'),
    [datePrefix]: list('today|tomorrow|yesterday|this|tonight'),
    [partPrefix]: list('in the|at|this'),
    [todayPart]: list('this|tonight'),
    [coming]: ['this coming'],
    [nextMonth]: ['next month'],
    [everyMonth]: ['every month'],
    [weekEnd]: list('the end of the week|end of the week'),
    [rangeDay]: list('-|–|—|to|/|&|and|or'),
    [between]: ['between'],
    [by]: ['by'],
    [before]: ['before'],
    [queryCurrent]: list('my|the|our'),
    [nextCount]: list('next|in the next'),
    [onlinePlace]: list('on|via'),
    [room]: list('room|gate|hall|building|floor|platform'),
    [generalPlace]: list('the|my|our'),
    [simplePlace]: list('home|work|school'),
    [placeTail]: list('place|office'),
    [noPlace]: list('person|detail|time'),
    [street]: list('street|st|road|rd|avenue|ave|lane|ln|drive|dr|square|way|boulevard|blvd'),
    [online]: list('zoom|teams|google|facetime|whatsapp|skype|webex'),
    [placeStop]: list('with|at|on|in|tomorrow|today|about|for|next|last|this'),
    [nameBlock]: list('the|a|an|my|our|your|his|her|their|this|that'),
    [pronoun]: list('me|you|him|her|us|them'),
    [nameAfter]: list('about|for|re|on'),
    [namePrompt]: list('with|w|w/|and|&'),
    [nameVerb]: list('to|for'),
    [nameThinking]: list('like|want|say|think|feel|need'),
    [noUnknown]: list('the|my|our|a|an|it|hr|vpn|mum|family'),
    [address]: list('dr|mr|mrs|ms|prof'),
    [celebration]: list('birthday|party|wedding|anniversary|graduation|farewell'),
    [join]: list('and|&|with|w'),
    [repeatKeep]: list('daily|weekly'),
    [lunar]: ['lunar'],
    [lunarPrefix]: ['lunar'],
  },
  suffixDays: {},
  spanUnits: {
    week: 'week',
    month: 'month',
    year: 'year',
  },
  lunarMonths: {},
  clockH: false,
  dayFirst: false,
  weekdays: aliases({
    'sunday|sun': 0,
    'monday|mon': 1,
    'tuesday|tue|tues': 2,
    'wednesday|wed|weds': 3,
    'thursday|thu|thurs': 4,
    'friday|fri': 5,
    'saturday|sat': 6,
  }),
  months: aliases({
    'january|jan': 1,
    'february|feb': 2,
    'march|mar': 3,
    'april|apr': 4,
    may: 5,
    'june|jun': 6,
    'july|jul': 7,
    'august|aug': 8,
    'september|sep|sept': 9,
    'october|oct': 10,
    'november|nov': 11,
    'december|dec': 12,
  }),
  relative: {
    'the day after tomorrow': 2,
    today: 0,
    tomorrow: 1,
    tmrw: 1,
    tmr: 1,
    yesterday: -1,
    tonight: 0,
  },
  parts: aliases({
    morning: 'morning',
    midday: 'midday',
    afternoon: 'afternoon',
    'evening|night|tonight': 'evening',
  }),
  units: aliases({
    'minute|minutes|min|mins|m': 1,
    'hour|hours|hr|hrs|h': 60,
    'day|days': 1440,
    'week|weeks': 10080,
  }),
  numbers: aliases({
    'a|an|one|first': 1,
    'two|second': 2,
    'three|third': 3,
    'four|fourth': 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirty: 30,
    half: 0.5,
    quarter: 0.25,
    last: -1,
  }),
  with: list('with|w|w/'),
  and: list('and|&'),
  places: list('at|in|@|on|via'),
  verbs: list('call|meet|visit|ask|email|text|send|talk|see'),
  repeats: aliases({
    'daily|every day': 'day',
    'weekly|every week': 'week',
    monthly: 'month',
    'every weekday': 'weekday',
    'every morning': 'morning',
    'every 2 weeks|every two weeks': 'fortnight',
    'every other': 'other',
    'every evening|every night': 'evening',
    'every afternoon': 'afternoon',
  }),
  halves: aliases({
    'breakfast|brunch|standup|sunrise|morning': 0,
    'dinner|supper|drinks|table|party|concert|show|theatre|movie|cinema|bar|night|evening|afternoon': 12,
  }),
  counts: list('km|mile|miles|people|person|pages|page|dollars|percent|ideas|items|seats'),
  meals: aliases<[number, number]>({
    breakfast: [7, 10],
    brunch: [10, 13],
    lunch: [11.5, 14],
    'dinner|supper': [18, 21],
  }),
  spans: {
    'next week': 'week+1',
    'this week': 'week',
    'this weekend': 'weekend',
    'next month': 'month+1',
    'this month': 'month',
    'this year': 'year',
    'next year': 'year+1',
  },
  markers: ['meeting'],
  roles: aliases({
    'my co-founder': 'co-founder',
    'my boss|my manager': 'boss',
    'my client': 'client',
    'my investor': 'investor',
    'my coworker': 'coworker',
    'my partner|my husband|my wife|my girlfriend|my boyfriend': 'partner',
  }),
  names: list('an|my|me|bill|art|mark|grace|will|may|june|april|rose|hope|joy|son|long|van'),
}
export const vietnamese: Table = {
  syntax: {
    [nonHours]: ['nửa'],
    [clockOnlyMarkers]: list('lúc|khoảng'),
    [compactHour]: ['h'],
    [bareTomorrow]: ['mai'],
    [dateMarkers]: list('ngày|trước'),
    [clockMarkers]: list('lúc|khoảng'),
    [clockUnits]: list('h|g|giờ'),
    [halfSuffix]: ['rưỡi'],
    [rangeStart]: ['từ'],
    [rangeJoin]: ['đến'],
    [rangeEnd]: ['đến'],
    [delayAfter]: ['nữa'],
    [every]: ['mỗi'],
    [partBeforeDay]: list('sáng|trưa|chiều|tối'),
    [monthEnd]: ['cuối tháng'],
    [nextWeekSuffix]: list('tuần sau|tuần tới'),
    [localPlace]: list('văn phòng|sân bay|nhà|trường|bệnh viện|công ty'),
    [now]: ['bây giờ'],
    [allDay]: ['cả ngày'],
    [midnight]: ['nửa đêm'],
    [minusMinutes]: ['kém'],
    [datePrefix]: list('mai|nay'),
    [daySuffix]: list('này|tới'),
    [nextMonth]: ['tháng sau'],
    [dateDay]: ['ngày'],
    [rangeDay]: list('đến|và'),
    [onlinePlace]: list('trên|qua'),
    [room]: list('tầng|phòng'),
    [placeStop]: list('với|sáng|chiều|tối|ngày|lúc'),
    [namePrompt]: list('với|và'),
    [address]: list('anh|chị|cô|chú|bác|em'),
    [parents]: list('ba mẹ|bố mẹ'),
    [join]: list('và|với'),
    [lunar]: ['âm lịch'],
    [lunarMonth]: list('tháng giêng|tháng chạp'),
    [lunarDay]: ['rằm'],
    [lunarStart]: ['mùng'],
  },
  suffixDays: {
    mai: 1,
    nay: 0,
  },
  spanUnits: {
    tuần: 'week',
    tháng: 'month',
    năm: 'year',
  },
  lunarMonths: {
    'tháng giêng': 1,
    'tháng chạp': 12,
  },
  clockH: true,
  dayFirst: true,
  weekdays: aliases({
    'thứ hai|thứ 2|t2': 1,
    'thứ ba|thứ 3|t3': 2,
    'thứ tư|thứ 4|t4': 3,
    'thứ năm|thứ 5|t5': 4,
    'thứ sáu|thứ 6|t6': 5,
    'thứ bảy|thứ 7|t7': 6,
    'chủ nhật|cn': 0,
  }),
  months: {
    'tháng 1': 1,
    'tháng 2': 2,
    'tháng 3': 3,
    'tháng 4': 4,
    'tháng 5': 5,
    'tháng 6': 6,
    'tháng 7': 7,
    'tháng 8': 8,
    'tháng 9': 9,
    'tháng 10': 10,
    'tháng 11': 11,
    'tháng 12': 12,
  },
  relative: aliases({ 'hôm nay': 0, 'ngày mai|mai': 1, 'ngày kia|ngày mốt': 2, 'hôm qua|tối qua': -1 }),
  parts: {
    sáng: 'morning',
    trưa: 'midday',
    chiều: 'afternoon',
    tối: 'evening',
  },
  units: {
    phút: 1,
    p: 1,
    tiếng: 60,
    giờ: 60,
    ngày: 1440,
    tuần: 10080,
  },
  numbers: {
    một: 1,
    hai: 2,
    ba: 3,
    bốn: 4,
    năm: 5,
    sáu: 6,
    bảy: 7,
    tám: 8,
    chín: 9,
    mười: 10,
    nửa: 0.5,
  },
  with: ['với'],
  and: ['và'],
  places: list('ở|tại|trên|qua'),
  verbs: list('gọi|gặp|hẹn|nhắn'),
  repeats: aliases({
    'mỗi ngày|hằng ngày|hàng ngày': 'day',
    'hằng tuần|hàng tuần|mỗi tuần': 'week',
    'mỗi sáng': 'morning',
  }),
  halves: aliases({ 'ăn sáng|sáng': 0, 'ăn tối|chiều|tối': 12 }),
  counts: list('người|trang|cây'),
  meals: {
    'ăn sáng': [7, 10],
    'ăn trưa': [11.5, 14],
    'ăn tối': [18, 21],
  },
  spans: aliases({
    'tuần này': 'week',
    'tuần sau|tuần tới': 'week+1',
    'tháng sau': 'month+1',
    'tháng này': 'month',
    'năm nay': 'year',
    'năm sau': 'year+1',
    'cuối tuần|cuối tuần này': 'weekend',
  }),
  markers: list('họp|thứ'),
  roles: aliases({ sếp: 'boss', 'vợ|chồng|bạn gái|bạn trai': 'partner' }),
  names: list('mai|thu|sang|tuan|thang|hai|ba|tu|nam|anh|chi|em|hoa'),
}
export const languages = [english, vietnamese]
export function dictionary<K extends Exclude<keyof Table, 'syntax' | 'clockH' | 'dayFirst'>>(
  name: K,
): Table[K] {
  const entries = languages.map((language) => language[name])
  return (Array.isArray(entries[0]) ? entries.flat() : Object.assign({}, ...entries)) as Table[K]
}
export const weekdays = dictionary('weekdays'),
  months = dictionary('months'),
  units = dictionary('units')
export const numbers = dictionary('numbers'),
  parts = dictionary('parts'),
  halves = dictionary('halves'),
  meals = dictionary('meals')
export const roles = dictionary('roles')
const syntaxWords = Object.fromEntries(
  Array.from(new Set(languages.flatMap((language) => Object.keys(language.syntax)))).map((name) => [
    name,
    languages.flatMap((language) => language.syntax[Number(name) as Syntax] ?? []),
  ]),
) as Record<Syntax, string[]>
export const terms = (name: Syntax): string[] => syntaxWords[name] ?? []
export const is = (word: string, name: Syntax): boolean => terms(name).includes(word)
export const ordinaryNames = new Set(
  languages
    .flatMap((language) => [
      ...language.names,
      ...Object.keys(language.weekdays),
      ...Object.keys(language.months),
      ...Object.keys(language.numbers),
      ...Object.keys(language.parts),
      ...language.verbs,
    ])
    .map(fold),
)
export const normal = (text: string): string => text.normalize('NFC').toLowerCase()
const entries = (table: Table): string[] =>
  Object.entries(table).flatMap(([key, value]) => {
    if (key === 'names') return []
    if (Array.isArray(value)) return value
    if (key === 'syntax') return (Object.values(value) as string[][]).flat()
    return typeof value === 'object' ? Object.keys(value) : []
  })
type PartDay = [Table['parts'][string], number, number]
export const lexicons = languages.map((table, index) => {
  const pairs = Object.fromEntries(
    Object.entries(table.parts).flatMap(([word, part]) =>
      Object.entries(table.suffixDays).map(([suffix, days]) => [
        word + ' ' + suffix,
        [part, days, word.split(' ').length] as PartDay,
      ]),
    ),
  )
  const terms = new Set([...entries(table), ...Object.keys(pairs)])
  const singles = new Map(
    [...terms].filter((term) => !term.includes(' ')).map((term) => [fold(term), term]),
  )
  return { _sentence_table: table, index, _sentence_terms: terms, _sentence_singles: singles, pairs }
})
export const nativeLexicons = lexicons.slice(1)
export const partDays: Record<string, PartDay> = Object.assign(
  {},
  ...lexicons.map((lexicon) => lexicon.pairs),
)
export const contextualForms = new Set(
  nativeLexicons.flatMap((lexicon) =>
    Object.keys(lexicon._sentence_table.weekdays).filter((form) => /\d/.test(form)),
  ),
)
export const nativeTerms = new Set(nativeLexicons.flatMap((lexicon) => [...lexicon._sentence_terms]))
export const englishTerms = new Set([
  ...english.markers,
  ...english.with,
  ...english.and,
  ...english.verbs,
  ...Object.keys(english.weekdays),
  ...Object.keys(english.months),
  ...Object.keys(english.relative),
  ...Object.keys(english.meals),
  ...Object.keys(english.parts),
  ...Object.keys(english.numbers),
  ...Object.keys(english.units).filter((word) => word.length > 1),
  ...[nameBlock, clockMarkers, dateMarkers, next, last, current, pronoun].flatMap(
    (group) => english.syntax[group as Syntax] ?? [],
  ),
])
export function pluralBase(word: string): string | undefined {
  for (const table of languages)
    for (const suffix of table.syntax[pluralSuffix] ?? []) {
      if (
        word.endsWith(suffix) &&
        table.weekdays[word] === undefined &&
        table.weekdays[word.slice(0, -suffix.length)] !== undefined
      ) {
        return word.slice(0, -suffix.length)
      }
    }
}
export const zones: Record<string, string | number> = {
  pt: 'America/Los_Angeles',
  pst: -8,
  pdt: -7,
  mt: 'America/Denver',
  ct: 'America/Chicago',
  et: 'America/New_York',
  est: -5,
  edt: -4,
  gmt: 0,
  utc: 0,
  bst: 1,
  cet: 1,
  cest: 2,
  ict: 7,
  sgt: 8,
  jst: 9,
  kst: 9,
  ist: 5.5,
  aest: 10,
}

export const shortUnit = (value: number): boolean => value === 1 || value === 60
