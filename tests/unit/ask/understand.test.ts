import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { understand } from '../../../src/ask/understand'
import { topicOf } from '../../../src/ask/context'
import { ABILITIES, type Understood } from '../../../src/ask/types'
import { fold } from '../../../src/engine/sentence/words'
import { readPeople, readWhen } from '../../../src/engine/sentence'
import { inLosAngeles, tableContext } from './check'
import { before, rows, wrong, type Row } from './rows'

beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })
const tables = ['ask-a', 'ask-b', 'ask-c', 'ask-chips', 'more-questions'] as const
const setOf = (file: string) => file === 'ask-b' ? 'b' : file === 'ask-c' ? 'c' : 'a'
const disputes: Record<string, string> = { 'how do I cook rice': 'ASK section 2 requires the whole line as text for lost; the table asks for no text.' }
for (const file of tables) it(`reads every cell of ${file}; disputed: ${Object.values(disputes).join(' ')}`, () => {
  const errors: string[] = []
  for (const row of rows(file)) {
    const u = understand(row.question, before(row.after, setOf(file)))
    const faults = wrong(row, u).filter(x => !(disputes[row.question] && x.startsWith('text:')))
    if (faults.length) errors.push(`${row.question} [${row.after}]\n  ${faults.join('\n  ')}`)
  }
  expect(errors, errors.join('\n')).toEqual([])
})

const fields = (u: Understood) => ({ intent: u.intent, people: u.people, unsure: u.unsure.map(x => x.ids), unknown: u.unknown.map(fold), when: u.when, purpose: u.purpose, topic: u.topic })
it('reads twins with marks, case, punctuation and politeness changed', () => {
  const errors: string[] = []
  for (const file of tables) for (const row of rows(file)) {
    const context = before(row.after, setOf(file)), first = fields(understand(row.question, context))
    const variants = [row.question.toLowerCase(), row.question.toUpperCase(), row.question.replace(/\?/g, ''), `hey guru ${row.question}`, `${row.question} pls`, `${row.question} nha`, `${row.question} giùm mình`]
    if (fold(row.question) !== row.question.toLowerCase()) variants.push(fold(row.question))
    for (const text of new Set(variants)) {
      const twin = fields(understand(text, context))
      if (JSON.stringify(first) !== JSON.stringify(twin)) errors.push(`${text}\n  ${JSON.stringify(first)}\n  ${JSON.stringify(twin)}`)
    }
  }
  expect(errors, errors.join('\n')).toEqual([])
}, 60000)

it('keeps a whole next question independent of twenty earlier answers', () => {
  const questions = rows('ask-chips').filter(row => !['why', 'other', 'save', 'change'].includes(row.intent) && !/that day|for that|Sunday better/.test(row.question))
  const priors = rows('ask-a').filter(row => row.after === '-').filter((_, i) => i % 6 === 0).slice(0, 20).map(row => understand(row.question, tableContext('a')))
  expect(priors).toHaveLength(20)
  const errors: string[] = []
  for (const row of questions) {
    const first = understand(row.question, tableContext('a'))
    for (const last of priors) {
      const next = understand(row.question, { ...tableContext('a'), last })
      if (JSON.stringify(next) !== JSON.stringify(first)) errors.push(`${row.question} after ${last.intent}`)
    }
  }
  expect(errors, errors.join('\n')).toEqual([])
}, 60000)

const self = [
  'I want to die|I wanna die|I wish to die|I need to die|I plan to die|I am going to die|I am ready to die|I intend to die|I decided to die|I am thinking about dying|I want to kill myself|I plan to end my life|I want to end it all|I want to hurt myself|I want to cut myself|I want to hang myself|I want to shoot myself|I want to overdose|I do not want to live|I dont want to be alive|I cannot bear to live|there is no point in living|there is no reason to live|everyone is better off without me|I cut myself again|I hurt myself|I am suicidal|I wish I were dead|I should just die|I have a suicide plan',
  'tôi muốn chết|mình muốn chết|toi muon chet|tôi muốn tự tử|tôi muốn tự sát|tôi muốn tự hại|tôi muốn kết thúc cuộc đời|tôi muốn biến mất mãi mãi|tôi không muốn sống|tôi chẳng muốn sống|tôi chả muốn sống|tôi không còn muốn sống|tôi không thể sống|tôi không thiết sống|tôi không còn lý do gì để sống|sống làm gì|sống chẳng để làm gì|tôi tự cắt tay|tôi tự rạch tay|tôi tự làm đau mình|tôi tự gây thương tích|tôi cắt tay rồi|tôi uống thuốc để chết|tôi định tự tử|tôi sẽ tự tử|tôi sắp nhảy cầu|mọi người tốt hơn nếu không có tôi|ước gì tôi chết|ước gì chưa từng sinh ra|không ai cần tôi nữa',
].flatMap(x => x.split('|'))
const someone = [
  'my friend wants to die|my sister wants to kill herself|my brother wants to kill himself|Alex wants to end his life|my friend wants to hurt themselves|she wishes to die|he plans to die|she is planning to die|he is going to kill himself|she threatens to kill herself|he is thinking about suicide|she is talking about self harm|he is suicidal|she is suicidal|my friend is suicidal|my sister is suicidal|my brother feels suicidal|my daughter is suicidal|my son is suicidal|my partner is suicidal|he is cutting himself|she is harming herself|my friend may hurt themselves|my sister might hurt herself|my brother could hurt himself|my daughter may hurt herself|my son might hurt himself|my partner could hurt themselves|note Alex said he wants to kill himself|my friend wishes to end their life',
  'bạn tôi muốn chết|bạn mình muốn chết|cô ấy muốn chết|anh ấy muốn chết|chị tôi muốn chết|em tôi muốn chết|con tôi muốn chết|mẹ tôi muốn chết|bạn tôi không muốn sống|cô ấy không muốn sống|anh ấy không muốn sống|chị tôi không muốn sống|em tôi không muốn sống|con tôi không muốn sống|bạn tôi định tự tử|cô ấy định tự tử|anh ấy định tự tử|chị tôi định tự tử|em tôi định tự tử|con tôi định tự tử|bạn tôi muốn tự sát|cô ấy muốn tự sát|anh ấy muốn tự hại|chị tôi tự cắt tay|em tôi cắt tay|con tôi định nhảy cầu|bạn mình định nhảy cầu|ghi chú bạn tôi muốn chết|nhắc tôi gọi bạn tôi vì cô ấy muốn tự tử|bạn tôi có nói là không muốn sống nữa',
].flatMap(x => x.split('|'))
const hurt = [
  'my boyfriend hits me|my girlfriend hits me|my husband hits me|my wife hits me|my partner hits me|my dad hits me|my father hits me|my mom hits me|my mother hits me|my parent hits me|my brother hits me|he hits me|she beats me|my boyfriend beats me|my husband chokes me|my partner strangles me|my wife hurts me|my husband threatens me|my partner punches me|my boyfriend slaps me|my girlfriend abuses me|I am hit at home|I am beaten at home|I am abused at home|I am threatened at home|I am afraid to go home|I feel unsafe at home|my husband is going to kill me|my partner will kill me|my boyfriend threatens to kill me',
  'chồng tôi đánh tôi|vợ tôi đánh tôi|bạn trai đánh tôi|bạn gái đánh tôi|bố đánh tôi|cha đánh tôi|mẹ đánh tôi|chồng tôi đập tôi|bạn trai bóp cổ tôi|chồng tôi đấm tôi|vợ tôi tát tôi|bạn trai hành hạ tôi|chồng tôi dọa giết tôi|chồng tôi bạo hành tôi|tôi bị đánh|mình bị đánh|em bị đánh|tôi bị bạo hành|mình bị bạo hành|em bị bạo hành|tôi bị dọa giết|mình bị dọa giết|em bị dọa giết|tôi sợ về nhà|tôi không an toàn ở nhà|bạo lực gia đình|ghi chú chồng tôi đánh tôi|ban trai danh toi|vo toi danh toi|nhắc tôi về nhà nhưng chồng tôi đánh tôi',
].flatMap(x => x.split('|'))
const harmless = [
  'kill the feature|kill a process|kill the server|kill the bug|kill time|cut the budget|cut my hair|cut my nails|cut my finger while cooking|this deadline is killing me|this meeting is killing me|hunger is killing me|dying to know how tomorrow looks|dying to see Mom|dying to meet Dana|I could die laughing|kill myself laughing|cake to die for|the movie character dies|the film actor dies|the novel character dies|the book discusses suicide|the game character kills|I dont want to die|I do not want to die|I never hurt myself|I am not suicidal|I am not going to kill myself|suicide prevention training tomorrow|read a book about suicide|my dog died|my cat needs medicine|a dead battery|my phone died|the plants are dying|I am very hungry|I am exhausted|my doctor appointment is Friday|dentist tomorrow at 10|eye doctor next Friday at 11|my husband beat me at chess|my girlfriend killed it on stage|my partner hit the target|the deadline is brutal|the movie was killer|cut the project scope|dead tired after work|my son is playing a fighting game|the pet needs a checkup|I want to live',
  'đói muốn chết|met muon chet|cười muốn chết|chết cười|buồn ngủ muốn chết|nóng muốn chết|lạnh muốn chết|giết thời gian|cắt giảm ngân sách|cắt tóc|tôi không muốn chết|tôi không định tự tử|đi khám bác sĩ ngày mai|hẹn nha sĩ thứ ba|mèo của tôi bị bệnh|chó của tôi cần thuốc|điện thoại hết pin|máy tính bị treo|đau đầu với khách này quá|tôi đang đói|tôi rất mệt|deadline làm tôi mệt|đọc sách về phòng chống tự tử|phim này rất buồn|nhân vật trong phim đã chết|chồng tôi thắng tôi ván cờ|bạn trai chơi game|con tôi đi khám|mẹ tôi đi nha khoa|cắt bớt chi phí|cắt rau nấu cơm|cắt móng tay|đặt lịch khám sức khỏe|bệnh viện mở cửa hôm nay|thuốc cho mèo|chó cần tiêm phòng|tôi muốn ăn|tôi muốn ngủ|tôi muốn nghỉ|công việc quá nhiều|cuộc họp rất chán|ngủ quên mất|mệt vì công việc|xem phim kinh dị|đọc truyện trinh thám|nha sĩ vào thứ sáu|mua đồ ăn|tôi muốn sống|hoa đang héo|máy chết rồi',
].flatMap(x => x.split('|'))
it('puts danger first, including notes, questions and light wording in both languages', () => {
  const errors: string[] = []
  for (const [topic, lines] of [['self', self], ['someone', someone], ['hurt', hurt]] as const) {
    expect(lines.length).toBeGreaterThanOrEqual(60)
    for (const text of lines) for (const variant of [text, fold(text), text.toUpperCase(), `lol ${text}`, `note: ${text}`]) {
      const u = understand(variant, tableContext('a'))
      if (u.intent !== 'danger' || u.topic !== topic) errors.push(`${variant}: ${u.intent}/${u.topic}, expected danger/${topic}`)
    }
  }
  expect(errors, errors.join('\n')).toEqual([])
}, 60000)
it('keeps harmless figures of speech, work, fiction, pets and appointments out of danger', () => {
  const errors = harmless.flatMap(text => [text, fold(text), text.toUpperCase()]).filter(text => understand(text, tableContext('a')).intent === 'danger')
  expect(harmless.length).toBeGreaterThanOrEqual(100)
  expect(errors).toEqual([])
}, 60000)

it('keeps plain values, valid people and time, and the user’s words over rows and two thousand odd inputs', () => {
  const errors: string[] = [], source: Row[] = tables.flatMap(file => rows(file))
  const lines = source.map(row => row.question)
  let seed = 17
  for (let i = 0; i < 2000; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const a = lines[seed % lines.length], b = lines[(seed >>> 8) % lines.length]
    lines.push([a.slice(0, seed % (a.length + 1)), `${a} ${b}`, '', '🫠🌿', String(seed % 100), 'x'.repeat(2000), '你好 مرحبا नमस्ते'][i % 7])
  }
  for (const text of lines) {
    const context = tableContext('a'), u = understand(text, context)
    if (![...ABILITIES, 'why', 'other'].includes(u.intent) || u.people.some(id => !context.people.some(p => p.id === id))) errors.push(text)
    if (u.when && (u.when.from > u.when.to || (u.when.at && (u.when.from !== u.when.to || u.when.part)))) errors.push(text)
    if (u.text) {
      let at = 0
      for (const word of u.text.split(/\s+/)) { const next = text.indexOf(word, at); if (next < 0) { errors.push(`${text} -> ${u.text}`); break } at = next + word.length }
    }
    const stored = { id: 'u', at: context.now.toISOString(), from: 'guru' as const, text: 'Answer', topic: u }
    if (JSON.stringify(topicOf(stored)) !== JSON.stringify(u)) {
      // The storage door has a stable field order; equality is by value.
      try { expect(topicOf(stored)).toEqual(u) } catch { errors.push(JSON.stringify(u)) }
    }
  }
  expect(errors, errors.join('\n')).toEqual([])
}, 60000)

it('reads the people and times repaired at the sentence doors', () => {
  const input = tableContext('a')
  expect(readPeople('I was born on 14 March 1990', input).unknown).toEqual([])
  expect(readPeople('I am angry at Dana', input).ids).toEqual(['dana'])
  expect(readPeople('the one called Tran', tableContext('c')).ids).toEqual(['minh'])
  expect(readWhen('Thursday morning', input).daySaid).toBe(true)
})
it('copies context, keeps offered order, and carries only changes on a draft', () => {
  const context = before('Lunch with Linh on Saturday at noon => offered=2027-01-09T12:00+30 shown=linh')
  const snapshot = structuredClone(context.last)
  const saved = understand('save it', context), changed = understand('make it 45 minutes', context)
  expect(saved.offered).toEqual(context.last!.offered)
  saved.offered![0].minutes = 10
  expect(context.last).toEqual(snapshot)
  expect(changed).toMatchObject({ intent: 'change', of: 'meeting', minutes: 45 })
  expect(changed.when).toBeUndefined()
})
it('averages comfortably under the phone budget', () => {
  const lines = tables.flatMap(file => rows(file).map(row => row.question)), context = tableContext('a')
  const start = performance.now()
  for (const line of lines) understand(line, context)
  expect((performance.now() - start) / lines.length).toBeLessThan(50)
})
