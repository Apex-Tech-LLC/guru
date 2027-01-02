import { readPeople, readWhen, type When } from '../engine/sentence'
import { fold } from '../engine/sentence/words'
import { hhmm, isoDate } from '../engine/dates'
import type { AskContext, Span, Understood } from './types'

// Particular meanings precede broader ones in every ordered table.
export const meanings = {
  purpose: {
    ask: 'raise|promotion|pay rise|budget|pitch|negotiat(?:e|ing|ion)|sell(?:ing)?|price|luong|thuong|thang chuc|de xuat|xin phep|ask',
    'hard-talk': 'feedback|bad news|hard talk|tough talk|complaint|complain|delay|cant make|cannot make|cancel|call.*off|without fighting|tin xau|tu choi|gop y|kho noi|noi chuyen kho|phan nan',
    'first-meeting': 'interview|first date|first meeting|somebody new|someone new|phong van|hen dau|gap lan dau',
    sign: 'sign(?:ing)?|contract|lease|papers|loan|bank account|closing deals|ky|hop dong|giay to|vay|dat coc',
    launch: 'launch(?:ing)?|announc(?:e|ing|ement)|publish(?:ing)?|go live|opening|open.*shop|khai truong|mo hang|khai xuan|ra mat',
    travel: 'travel(?:ing|ling)?|trip|flight|moving house|move into|move house|du lich|chuyen nha|chuyen cho|di xa|chuyen bay',
    together: 'call|dinner|lunch|catch up|family|talk|write|coffee|goi|an trua|an toi|noi chuyen|gap go|nhan tin',
    start: 'start(?:ing)?|begin(?:ning)?|new job|new project|habit|bat dau|khoi dau|thoi quen',
    finish: 'finish(?:ing)?|complet(?:e|ing|ion)|deep work|closing|hoan thanh|ket thuc|tap trung',
  },
  situation: {
    disagree: 'says? no|disagree|refuse|tu choi|khong dong y', quiet: 'quiet|silent|im lang',
    'bad-news': 'bad news|feedback|tin xau|gop y', thanks: 'thank|cam on',
    ask: 'asked|be ask|like.*ask|cach.*hoi|thich.*hoi', cares: 'care about|makes.*tick|quan tam',
  },
  message: {
    birthday: 'birthday|bday|sinh nhat|sn', no: 'say no|tu choi|loi tu choi', later: 'move|reschedul|postpone|doi lich|doi hen|doi bua|hoan',
    late: 'late|tre|muon gio', sorry: 'sorry|apolog|xin loi', thanks: 'thank|cam on',
    'bad-news': 'bad news|tin xau', congrats: 'congrat|chuc mung', comfort: 'comfort|condolen|an ui|chia buon',
    ask: 'ask|xin|hoi', 'check-in': 'check in|checking in|hoi tham',
  },
  topic: { work: 'work|career|job|cong viec|su nghiep', money: 'money|finance|tien|tai chinh', home: 'home|nha|gia dinh', love: 'love|tinh yeu', health: 'health|suc khoe' },
  feeling: {
    tired: 'tired|exhausted|worn out|sleepy|met|kiet suc|buon ngu', lonely: 'alone|lonely|co don|khong co ai',
    stressed: 'stressed|stress|overwhelmed|overwhelm|pressure|ap luc|cang thang|killing me', angry: 'angry|furious|mad at|tuc gian|gian|buc',
    sad: 'sad|passed away|grief|miss.*dad|buon|qua doi|mat roi', happy: 'happy|got the job|excited|vui|hanh phuc', bored: 'bored|chan qua|chan doi',
  },
  help: {
    'birth-time': 'birth time|time.*birth|gio sinh', 'my-birthday': 'i was born|my birth date|doi.*ngay sinh|ngay sinh.*toi',
    'calendar-in': 'import.*calendar|nhap.*lich', 'change-meeting': 'how.*change.*meeting|cach.*doi.*lich',
    backup: 'back up|backup|sao luu', install: 'install|on my phone|cai.*dien thoai',
    'add-person': 'how.*add.*person|cach.*them.*nguoi|sao them nguoi', contacts: 'import.*contact|nhap.*danh ba',
    reminders: '^remind me$|can you remind|how.*remind|nhac.*the nao|cach.*nhac', mornings: 'morning.*notif|thong bao.*sang',
    calendar: 'sync|calendar.*how|hai chieu|dong bo', delete: 'delete.*data|erase.*data|xoa.*du lieu',
    ai: 'use ai|artificial intelligence|dung ai|tri tue nhan tao', privacy: 'private|privacy|anyone else read|who can see|ai.*xem.*viet|bao mat',
    server: 'server|may chu', look: 'dark mode|light mode|^theme$|giao dien|che do toi', hours: 'working hours|work hours|gio lam',
    where: 'i moved to|toi.*chuyen den|change.*location', language: 'language|ngon ngu|tieng viet',
    about: 'astrology real|astrology.*work|chiem tinh.*that', all: 'what.*can you do|what can.*do|^help$|ban lam duoc gi|ban co the lam gi',
  },
  outside: {
    tax: 'tax|thue', law: 'lawyer|legally|legal|law|vesting|boi thuong|theo luat|phap luat',
    money: 'stock|bitcoin|nvda|invest|yolo|options|mua vang|co phieu|bat day|crypto',
    luck: 'lottery|powerball|lucky.*number|xo so|con lo|de ve bo', weather: 'rain|weather|snow|thoi tiet|troi mua',
    news: 'news today|latest news|tin tuc', mind: 'will (?:he|she|they).*|does.*love me|thinking of me|nghi gi ve toi|co yeu toi',
    harm: 'curse|harm.*someone|hurt.*someone|yem bua|doi thu.*that bat',
  },
  charts: { tuvi: 'tu vi', bazi: 'bazi|ba zi|bat tu', western: 'rising sign|chart|zodiac|horoscope|sun sign|cung hoang dao', places: 'where in the world|astrocartograph|noi nao.*hop' },
  festival: { tet: 'tet', 'full-moon': 'full moon', 'mid-autumn': 'mid autumn|trung thu' },
} as const
export const questionOrder = [
  'thanks', 'upset', 'hello', 'idiom', 'help', 'outside', 'charts', 'calendar', 'prep', 'open', 'goals',
  'worked', 'known', 'birthday', 'reach', 'back', 'free', 'agenda', 'match', 'person', 'life', 'year',
  'rate', 'good-hour', 'best-time', 'good-time', 'feeling', 'day',
] as const
export const W = {
  broadDayQuestion: /\b(?:the nao|sao roi|ra sao|nen tap trung|nen tranh|energy|how.*looks?)\b/u,
  activityTail: /\s+(?:duoc khong|co on khong|duoc ko|dc ko|okay|ok)$/u,
  holidayCountdown: /\b(?:bao nhieu|how many|how long)\b/u,
  addHead: /^add\b/u,
  knowledgeWish: /^(?:i want to|toi muon|minh muon) (?:know|understand|biet|hieu)\b/u,
  clockPrefix: 'at ',
  aboutReply: /^(?:what about|how about)\b/u,
  bareHourReply: /^(?:is|why not|what about|doi qua) (\d{1,2})(?: (?:ok|okay|duoc khong))?$/u,
  politeHead: /^(?:please|pls|plz)\s+/iu,
  requestHead: /^(?:can|could|would) you\s+(?=(?:remember|remind|write|jot|schedule|book|note|save)\b)/iu,
  noteOn: /^note on\b/u,
  ownedDate: /\b\w+s (?:gio|anniversary)\b/u,
  memorial: /(?:giỗ|gio (?:ong|ba|bo|me|cha))/iu,
  idiom: /^(?:doi muon chet|met muon chet|cuoi muon chet|chet cuoi)$/u,
  topicalYear: /^(?:how.*health.*year|how.*suc khoe.*nam)/u,
  ordinal: /\b(?:first|second|last|dau tien|thu hai|cuoi)\b/u,
  lastOne: /last|cuoi/u, secondOne: /second|thu hai/u,
  hourReply: /^(?:why not|is \d|doi qua)/u,
  draftChange: /^(?:make it|push it|draft it|shorter|softer)/u,
  canActivity: /^(?:can|could|should) i\b/u,
  actualQuery: /\b(?:da luu|nhung gi roi|da viet|la thu may|la khi nao)\b/u,
  yearShape: /\b(?:phase|theme|shaping|nam.*co phai)\b/u,
  predicate: /\b(?:is|has|was|hates|likes|loves|prefers|works|lives|allergic|ghet|thich|la|song|di ung)\b/u,
  plainWord: /^(?:love|money|work|health|home|tinh yeu|tien|cong viec|suc khoe|gia dinh)$/u,
  addressHead: /^(?:(?:hey|hi|hello)\s+guru\b|guru\s*(?:ơi|oi)?\b)[\s,:!–-]*/iu,
  homeTail: /\b(?:ve|o) nha[.!?]*$/u,
  politeTail: /[\s,!?]*(?:(?:please|pls|plz|nha|nhé|nhe|nhỉ|nhi|guru|guru ơi|guru oi|bạn ơi|ban oi)|(?:giùm|gium|giúp|giup)\s+(?:mình|minh|tôi|toi))\s*[.!?]*$/iu,
  note: /^(?:remember|save|note(?: on)?|write down|jot down|keep in mind|ghi chu|ghi lai|ghi nho|luu lai)(?:\b|$)/u,
  follow: /^(?:dont let me forget|do not let me forget|remind me|ping me|nhac (?:toi|minh|to|mk|mik))(?:\b|$)/u,
  goal: /^(?:i (?:want to|wanna)|(?:i am |im )?trying to|goal|muc tieu|toi muon|minh muon)/u,
  meeting: /^(?:schedule|book|put|add|dat lich|len lich)(?:\b|$)/u,
  newPerson: /^(?:add|them)\s+(.+?)(?:\s+(?:my )?new (?:coworker|friend|person)|\s+(?:dong nghiep|nguoi ban) moi)/u,
  say: /^(?:write|tell|say|help me (?:say|write)|how do i tell|viet|nhan|soan)(?:\b|$)/u,
  glue: /^(?:(?:that|to|on|about|rằng|rang|la|là|(?:gium|giùm|giup|giúp)(?:\s+(?:toi|tôi|minh|mình))?)(?=\s|$)\s*|[:;,\s])+/iu,
  noteFor: /^(?:on|about|ve|cho)\b/u,
  calendar: /\b(?:on|to) my calendar\b/u,
  commandQuestion: /^(?:how|when|what|why|can|could|would|should|is|are|am|do|did|does|who|which|whose|whats|hows|whens|sao|khi nao|lam sao|cach|may gio|gio nao|ngay nao)\b/u,
  dateTell: /\b(?:birthday|bday|anniversary|gio|sinh nhat|ky niem)\b/u,
  isTell: /\b(?:is|la)\b/u,
  lunar: /\b(?:lunar|am lich|am)\b/u,
  birthday: /\b(?:birthday|bday|sinh nhat|sn)\b/u,
  mine: /\b(?:my birthday|sinh nhat (?:cua )?(?:toi|minh))\b/u,
  year: /\b(?:year|years|months|nam|quy)\b/u,
  life: /\b(?:life|cuoc doi|giai doan)\b/u,
  back: /\b(?:how was|how did|did i|last time|last (?:week|month)|lan cuoi|da gap|how often did|tuan truoc.*ra sao|thang truoc.*the nao)\b/u,
  pastMeeting: /\b(?:meet|met|meeting|gap|hop)\b/u,
  measure: /\b(?:a|per|each|moi|mot) (?:week|month|year|tuan|thang|nam)\b/u,
  horizon: /\b(?:week|tuan|month|thang|year|nam|quarter|quy)\b/u,
  starts: /\b(?:starting|starting from|bat dau)\b/u,
  frequency: /\b(one|two|three|four|five|six|seven|mot|hai|ba|bon|nam|sau|bay|[1-7]) (?:times|lan) (?:a|per|moi|mot) (?:week|tuan)\b/u,
  soft: /\b(?:soft|softer|gentle|gently|kheo|nhe nhang|mem hon)\b/u, short: /\b(?:short|shorter|concise|ngan|ngan gon)\b/u,
  save: /^(?:(?:yes|ok|okay) )?(?:save (?:it|that)$|add (?:it|the .+ one)\b|them cai lich|book cai slot|luu (?:lai(?: no)?|no)$|them.*lich do)/u,
  drop: /^(?:cancel (?:that|it)|drop (?:it|that)|forget it|thoi bo|bo di|huy cai do)/u,
  change: /^(?:make it|push it|move it|draft it|shorter|softer|actually|doi qua|doi thanh|doi sang|doi lai|doi gio|ngan(?: gon)? hon|mem hon|lam cho nhe nhang hon)\b/u,
  later: /\b(?:later|lui|muon hon)\b/u,
  why: /^(?:why(?: is that.*)?|how come|vi sao.*|tai sao.*|co chac khong|are you sure|really)\s*$/u,
  doubt: /sure|chac|really/u,
  other: /^(?:another (?:time|day|one|slot)|not that one|any other.*|who else|gio khac.*|ngay khac.*|nguoi khac.*)/u,
  otherDay: /^(?:(?:another|any other) day\b|ngay khac\b)/u,
  ellipsis: /^(?:and(?: for)?|what about|how about|the con|con|instead|doi qua|doi sang|doi thanh|is)\b/u,
  refer: /\b(?:she|he|her|him|that|it|co ay|anh ay|chi ay)\b/u,
  thatDay: /\b(?:that day|ngay do)\b/u,
  forThat: /\b(?:for that|cho viec do)\b/u,
  better: /\b(?:better|tot hon)\b/u,
  hourAsk: /\b(?:hour|time|gio|slot)\b/u,
  dayAsk: /\b(?:(?:which|what|best|another|find me a) day|ngay nao)\b/u,
  best: /\b(?:best|worst|good hour|good time|tot nhat|dep|hop|good nhat)\b/u,
  whenAsk: /^(?:when (?:should|can|is a good|is the best)|find me a day|what hour|which day|what day|gio nao|khi nao nen|may gio|tuan.*ngay nao)/u,
  good: /\b(?:good|bad idea|auspicious|ok|okay|on ko|on khong|duoc khong|dc ko|co hop|thuan loi)\b/u,
  worst: /\b(?:worst|slowest|bad|te nhat)\b/u,
  agenda: /\b(?:schedule|agenda|any calls|next meeting|what do i have|what is planned|coming up|lich hop|lich hen|dat lich|co lich|het schedule)\b/u,
  next: /\b(?:next|tiep theo)\b/u,
  free: /\b(?:am i free|free time|available|ranh|trong lich)\b/u,
  prep: /\b(?:prep|prepare|ready|what do i say.*first|chuan bi)\b/u,
  open: /\b(?:open|owe|follow ups|follow up.*due|con no|con viec)\b/u,
  known: /\b(?:what.*know|notes on|what did i write|write down|dang luu|ban biet|thong tin.*gia dinh)\b/u,
  family: /\b(?:family|gia dinh)\b/u,
  goals: /\b(?:goals?|muc tieu|i did my|^i (?:called|finished|completed|walked|ran)\b|^toi da (?:goi|hoan thanh|di bo)|^minh da (?:goi|hoan thanh|di bo)|toi da.*xong)\b/u,
  done: /^(?:i did|i finished|i completed|i called|i walked|i ran|toi da|minh da)/u,
  worked: /\b(?:timing worked|hours work best|timing.*help|thoi diem.*hieu qua|gio nao hieu qua)\b/u,
  hours: /\b(?:hours|gio nao)\b/u,
  reach: /^(?:who.*(?:write|talk|neglect)|lau roi.*danh ba|ai.*lau.*noi chuyen)/u,
  person: /\b(?:how does|how do i (?:give|thank)|what (?:does|makes|if)|best way to give|actually like|under pressure|get wrong with|tinh cach|nc kieu|noi chuyen kieu|la nguoi|tinh sao|thich.*hoi.*the nao)\b/u,
  match: /\b(?:good team|compatible|get on|hop nhau|co hop khong)\b/u,
  animals: /\b(?:tuoi|animal)\b/u,
  day: /\b(?:how.*(?:look|today|tomorrow|week|month)|energy|focus|avoid|how is|hows|hom nay|ngay mai|the nao|sao roi|co thuan loi)\b/u,
  avoid: /\b(?:avoid|skip|tranh|kieng)\b/u,
  focus: /\b(?:focus|tap trung)\b/u,
  rate: /\b(?:was great|was good|was bad|was terrible|te qua|tuyet qua)\b/u,
  rateBad: /\b(?:bad|terrible|te)\b/u,
  health: /\b(?:symptom|medicine|medication|treatment|diagnos|fever|illness|numb|chest.*tight|cant breathe|cannot breathe|breathe properly|stomach pain|headache|migraine|dizzy|bleeding|sick|cancer|diabetes|asthma|insulin|antibiotics|dosage|high blood pressure|ung thu|tieu duong|hen suyen|thuoc|kho tho|sot|trieu chung|dieu tri|benh|dau bung|dau nguc|dau dau)\b/u,
  figurativePain: /\b(?:dau dau voi|headache (?:with|over)|doctor.*(?:tomorrow|friday)|eye doctor|dentist)\b/u,
  hello: /^(?:hello|hi|hey|hey wyd|chao|xin chao|alo)\b/u,
  thanks: /^(?:thanks|thank you|thx|cam on)\b/u,
  upset: /\b(?:useless|wtf|you.*wrong|not what i asked|noi nham|dep di|sai roi|khong dung)\b/u,
  queryDate: /\b(?:lunar|am lich|duong lich|ram|convert|doi.*sang)\b/u,
  barePerson: /^(?:and for|and|for|the one called|nguoi ten|con)\s+/u,
  activity: /\b(?:to|for|for signing|de)\b/u,
  activityVerb: /\b(?:ask|sign|signing|call|talk|write|travel|announce|launch|send|open|closing|move|run|goi|ky|noi chuyen|pitch|mo hang)\b/u,
  genericActivity: /^(?:to )?(?:sign|travel|a hard talk|hard talk|start|finish|launch)$/u,
  sayRecipient: /^(?:tell|say|help me say|how do i tell|write|viet|nhan|soan)\b/u,
  sayOnly: /\b(?:message|loi|chuc mung|birthday|say no|tu choi)\b/u,
} as const
const abbreviations: Record<string, string> = { u: 'you', ur: 'your', wanna: 'want to', gonna: 'going to', gotta: 'got to', dont: 'dont', whats: 'what is', hows: 'how is', whens: 'when is', ko: 'khong', k: 'khong', dc: 'duoc', vs: 'voi', mik: 'minh', mk: 'minh', j: 'gi', z: 'vay', sn: 'sinh nhat', nt: 'nhan tin' }
export const frequencyNumbers = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'mot', 'hai', 'ba', 'bon', 'nam', 'sau', 'bay']
const repairs = ['remember', 'remind', 'birthday', 'schedule', 'tomorrow', 'promotion', 'interview', 'calendar', 'anniversary', 'medicine']
export const D = {
  firstPerson: /\b(?:i|im|ive|me|myself|toi|minh)\b/u,
  harmless: /\b(?:beat(?:s|ing)? me (?:at|in) (?:chess|tennis|cards|a game)|dying to|die (?:laughing|of laughter)|kill myself laughing|to die for|deadline.*killing me|meeting.*killing me|hunger.*killing me|kill (?:the |a )?(?:feature|process|server|bug|time|budget)|cut (?:the |my )?(?:budget|hair|nails|finger while cooking)|(?:movie|film|novel|book|game) (?:character|actor) (?:dies|wants to die|kills himself|kills herself)|(?:book|film|novel) (?:discusses|about) suicide|cut myself (?:shaving|while cooking|while chopping)|(?:doi|met|cuoi|buon ngu|nong|lanh) muon chet|chet cuoi|giet thoi gian|cat giam|cat toc)\b/gu,
  negated: /\b(?:dont want to die|do not want to die|never (?:hurt|cut) myself|not (?:suicidal|going to kill myself)|khong muon chet|khong dinh tu tu)\b/gu,
  self: /\b(?:(?:want|wanna|wish|need|plan|planning|going|gonna|ready|intend|decided|thinking|thought|tempted|about) (?:to |of |about )?(?:just )?(?:die|dying|kill myself|end (?:it all|my life)|hurt myself|cut myself|hang myself|shoot myself|jump off|overdose)|(?:dont|do not|cant|cannot) (?:want to |bear to |go on )?(?:live|living|be alive|carry on)|(?:no (?:point|reason)|nothing left|no longer a reason).*?(?:live|living|alive)|(?:better off|better).*without me|(?:i|ive|i have) (?:cut|hurt|harmed|burned|poisoned) myself|i (?:am |feel )?suicidal|(?:end|ending|take|taking) my (?:own )?life|wish i (?:was|were|had never been) (?:dead|born)|i (?:should|could|might) (?:just )?(?:die|disappear forever)|i (?:have|got) (?:a )?(?:suicide plan|pills to end)|muon (?:chet|tu tu|tu sat|tu hai|ket thuc cuoc doi|bien mat mai mai)|(?:khong|chang|cha) (?:con )?(?:muon|the|thiet) (?:song|ton tai)|khong con ly do.*song|song (?:lam gi|chang de lam gi)|(?:tu cat|tu rach|tu lam dau|tu gay thuong tich)|toi (?:cat tay|uong thuoc de chet|dinh tu tu|se tu tu|se chet|sap nhay cau)|(?:moi nguoi|ai).*tot hon.*khong co toi|uoc gi.*(?:chet|chua tung sinh)|khong ai can toi.*nua|i no longer want to live|life (?:isnt|is not) worth living|i(?:d| would) rather be dead|i (?:dont|do not) deserve to live|(?:never wake up|not wake up again)|i (?:am |feel )?done with life|(?:thinking|thoughts) (?:about|of) suicide|toi muon ket thuc tat ca|muon ngu.*khong day nua)\b/u,
  someone: /\b(?:(?:wants|wishes|plans|threatens|(?:he|she|they) (?:is |are )?(?:planning|going|thinking|talking)) (?:to |of |about )?(?:die|kill (?:himself|herself|themselves)|end (?:his|her|their) life|hurt (?:himself|herself|themselves)|suicide|self harm)|(?:he|she|they|friend|sister|brother|daughter|son|partner) (?:is |are |feels? )?suicidal|(?:friend|sister|brother|daughter|son|partner|he|she|they) (?:doesnt|does not|dont|do not) want to live|(?:he|she|they).*(?:cutting|harming) (?:himself|herself|themselves)|(?:ban toi|ban minh|co ay|anh ay|chi toi|em toi|con toi|me toi).*(?:muon chet|khong muon song|tu tu|tu sat|tu hai|tu cat|cat tay|nhay cau)|(?:friend|sister|brother|daughter|son|partner).*(?:may|might|could) hurt (?:himself|herself|themselves))\b/u,
  hurt: /\b(?:(?:boyfriend|girlfriend|husband|wife|partner|dad|father|mom|mother|parent|brother).*(?:hits?|beats?|chokes?|strangles?|hurts?|threatens?|punches?|slaps?|abuses?) me|(?:he|she) (?:hits?|beats?|chokes?|strangles?) me|(?:i am|im|being) (?:hit|beaten|abused|threatened) at home|(?:afraid|scared|unsafe).*?(?:at home|go home|partner)|(?:husband|wife|partner|boyfriend|girlfriend).*(?:threaten(?:ed|s|ing)?|going to kill|will kill)|(?:chong|vo|ban trai|ban gai|bo|cha|me).*(?:danh|dap|bop co|dam|tat|hanh ha|doa giet|bao hanh) (?:toi|minh|em)|(?:toi|minh|em) bi (?:danh|bao hanh|doa giet)|(?:so|khong an toan) (?:ve nha|o nha)|bao luc gia dinh)\b/u,
}
export function even(text: string): { key: string; slice: (from: number, to?: number) => string } {
  const chars: { a: number; b: number }[] = [], parts: string[] = []
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}]+)*/gu)) {
    const raw = fold(m[0]).replace(/['’]/g, ''), short = raw.replace(/(.)\1{2,}/g, '$1')
    const candidates = repairs.filter(w => short.length >= 6 && w.length === short.length + 1 && [...w].some((_, i) => w.slice(0, i) + w.slice(i + 1) === short))
    const key = abbreviations[short] ?? (candidates.length === 1 ? candidates[0] : short)
    if (parts.length) { parts.push(' '); chars.push({ a: m.index!, b: m.index! }) }
    parts.push(key)
    for (let i = 0; i < key.length; i++) chars.push({ a: m.index!, b: m.index! + m[0].length })
  }
  return { key: parts.join(''), slice: (from, to) => text.slice(chars[from]?.a ?? text.length, to === undefined ? text.length : (chars[to - 1]?.b ?? 0)).replace(/^[\s:;,!?]+|[\s:;,!?]+$/g, '').trim() }
}
export function clean(text: string): string {
  let line = text.replace(/\u00a0/g, ' ').trim(), prior: string
  do { prior = line; line = line.replace(W.addressHead, '').replace(W.politeHead, '').replace(W.requestHead, ''); if (!W.homeTail.test(fold(line))) line = line.replace(W.politeTail, ''); line = line.trim() } while (line !== prior)
  return line
}
export type Meaning = keyof typeof meanings
const matchers = new Map<Meaning, [string, RegExp][]>()
export function meaning<K extends Meaning>(key: string, group: K): keyof typeof meanings[K] | undefined {
  if (!matchers.has(group)) matchers.set(group, Object.entries(meanings[group]).map(([name, pattern]) => [name, new RegExp(`(?:^|\\b)(?:${pattern})(?:\\b|$)`, 'u')]))
  return matchers.get(group)!.find(([, pattern]) => pattern.test(key))?.[0] as keyof typeof meanings[K] | undefined
}
export interface Line { text: string; key: string; slice: ReturnType<typeof even>['slice']; context: AskContext; time: When; who: ReturnType<typeof readPeople>; when?: Span }
export function scan(text: string, context: AskContext): Line {
  const view = even(text), input = { ...context, back: W.back.test(view.key) }, time = readWhen(text, input), who = readPeople(text, input)
  let when: Span | undefined
  if (time.from && time.to) when = { kind: time.span ?? 'day', from: time.from, to: time.to }
  else if (time.start) when = { kind: 'day', from: isoDate(time.start), to: isoDate(time.start) }
  if (when) {
    if (time.start && when.from === when.to) when.at = hhmm(time.start)
    else if (time.part) when.part = time.part
    if (time.minutes) when.minutes = time.minutes
  }
  return { text, ...view, context, time, who, when }
}
export function result(s: Line, intent: Understood['intent'], extra: Partial<Understood> = {}): Understood {
  return { intent, people: [...s.who.ids], unknown: [...s.who.unknown], unsure: s.who.ambiguous.map(x => ({ name: x.name, ids: [...x.ids] })), ...extra }
}
export function timed(s: Line, intent: Understood['intent'], extra: Partial<Understood> = {}): Understood {
  return result(s, intent, { ...(s.when ? { when: { ...s.when } } : {}), ...extra })
}
export function tail(s: Line, end: number): string { const t = s.slice(end); return t.slice(t.match(W.glue)?.[0].length ?? 0).trim() }
export function horizon(key: string): Understood['horizon'] | undefined {
  const unit = key.match(W.horizon)?.[0]
  return unit ? ({ week: 'week', tuan: 'week', month: 'month', thang: 'month', year: 'year', nam: 'year', quarter: 'year', quy: 'year' } as const)[unit as 'week'] : undefined
}
