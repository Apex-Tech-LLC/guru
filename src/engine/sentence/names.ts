import { firstName } from '../names'
import { dictionary, fold, months, weekdays, units } from './words'
import { key, lookup, match, phrase, overlaps, piece, words, type Piece, type Word } from './pieces'
export interface Person { id: string; name: string; role?: string }
const connectors = dictionary('and'), prompts = dictionary('with'), verbs = dictionary('verbs')
const capital = (s: string) => /^\p{Lu}/u.test(s)
const acronym = (s: string) => /^[A-Z]{2,4}$/.test(s)
export function readNames(w: Word[], people: Person[]) {
  const pieces: Piece[] = [], attendeeIds: string[] = [], ambiguous: {name:string;ids:string[]}[] = [], unknown: string[] = []
  const reserved: Piece[] = []
  let linked = false
  for(let i=0;i<w.length;i++) {
    const k=key(w,i), prev=key(w,i-1)
    if(w[i].opaque) continue
    const prompt=prompts.includes(k)
    if(prompt || connectors.includes(k) || k===',') {linked=prompt || linked;continue}
    if(k==='/' && prev==='w') continue
    if(acronym(w[i].text)) {linked=false;continue}
    let end=i, ids: string[] = []
    const possessive = k.endsWith("'s") || k.endsWith('’s')
    const base=possessive?k.slice(0,-2):k
    const celebration=['birthday','party','wedding','anniversary','graduation','farewell'].includes(key(w,i+1))
    const roleEnd = match(w,i,'my co-founder') || match(w,i,'my boss') || match(w,i,'my manager') || match(w,i,'my client') || match(w,i,'my investor') || match(w,i,'my coworker') || match(w,i,'my partner') || match(w,i,'my husband') || match(w,i,'my wife') || match(w,i,'my girlfriend') || match(w,i,'my boyfriend')
    if(roleEnd) {
      const role=key(w,i+1)==='co'?'co-founder':key(w,i+1)==='manager'?'boss':['husband','wife','girlfriend','boyfriend'].includes(key(w,i+1))?'partner':key(w,i+1)
      ids=people.filter(p=>p.role===role).map(p=>p.id);end=roleEnd
    } else {
      for(const p of people) {
        for(const label of [p.name,firstName(p.name)]) {
          const target=words(label), finish=possessive&&target.length===1&&fold(label)===base ? i+1 : match(w,i,target.map(t=>t.key).join(' '))
          if(!finish || (possessive&&!celebration)) continue
          if(finish>end) {end=finish;ids=[]}
          if(finish===end && !ids.includes(p.id)) ids.push(p.id)
        }
      }
    }
    const beforeVerb = i===0 && end===i+1 && ['will','may','mark'].includes(k) && verbs.includes(key(w,end || i+1))
    const calendar=months[k]!==undefined||weekdays[k]!==undefined
    const namePosition=linked || verbs.includes(prev) || i===0 && (['at','@'].includes(key(w,end)) || /^\d+$/.test(key(w,end)) && ['am','pm',':','h'].includes(key(w,end+1)))
    if(beforeVerb || calendar && !namePosition) {linked=false;continue}
    if(ids.length) {
      const name=w.slice(i,end).map(t=>t.text).join(' ')
      const guard=piece('person',i,end,ids,100,true);reserved.push(guard)
      if(ids.length>1) ambiguous.push({name,ids})
      else {
        if(!attendeeIds.includes(ids[0])) attendeeIds.push(ids[0])
        let a=i
        if(linked) {
          if(prompts.includes(prev)||connectors.includes(prev)||prev===',') a=i-1
          else if(prev==='/'&&key(w,i-2)==='w') a=i-2
          if(key(w,a-1)===',' && connectors.includes(prev)) a--
        }
        pieces.push(piece('person',a,end,ids,100,!linked))
      }
      i=end-1;continue
    }
    // Unknown people need a person-taking prompt, and never consume a calendar phrase.
    if((linked || verbs.includes(prev)) && capital(w[i].text) && !calendar && !['the','my','our','a','an','it','hr','vpn'].includes(k) && !possessive) {
      end=i+1
      if(['dr','mr','mrs','ms','prof'].includes(k) && key(w,end)==='.') end++
      while(end<w.length && capital(w[end].text) && !w[end].opaque && months[key(w,end)]===undefined && weekdays[key(w,end)]===undefined && !acronym(w[end].text)) end++
      if(!['mum','grandma','family'].includes(k) || k==='grandma') unknown.push(w.slice(i,end).map(t=>t.text).join(' ').replace(' .','.'))
      if(linked) {
        const first=pieces.find(p=>!p.keep && prompts.includes(key(w,p.a)))
        if(first) {pieces.push(piece('person',first.a,first.a+1,[],100,true));first.a++}
        if(connectors.includes(prev)) pieces.push(piece('person',i-1,i,[],100))
      }
      reserved.push(piece('person',i,end,null,100,true));i=end-1;continue
    }
    linked=false
  }
  return {pieces,reserved,attendeeIds,ambiguous,unknown}
}
const placeWords=dictionary('places')
const street = new Set(['street','st','road','rd','avenue','ave','lane','ln','drive','dr','square','way','boulevard','blvd'])
const online=new Set(['zoom','teams','google','facetime','whatsapp','skype','webex'])
export function readPlaces(w: Word[]): Piece<string>[] {
  const found: Piece<string>[] = []
  for(let i=0;i<w.length;i++) {
    const k=key(w,i)
    if(w[i].text.startsWith('http')) {found.push(piece('place',i,i+1,w[i].text,100));continue}
    if(!placeWords.includes(k)) continue
    let j=i+1, end=j, first=key(w,j)
    if(['on','via'].includes(k) && !online.has(first)) continue
    if(['person','detail','time'].includes(first) || first==='the' && ['morning','afternoon','evening','night'].includes(key(w,j+1))) continue
    const room=['room','gate','hall','building','floor','platform'].includes(first)
    const general=['the','my','our'].includes(first)
    if(['home','work','school'].includes(first)) end=j+1
    else if(room) {end=j+1;if(/^[a-z]?\d/i.test(key(w,end))) end++}
    else if(general) {
      end=j+1
      while(end<w.length && end<j+4 && /^[\p{L}]/u.test(key(w,end)) && !['with','at','on','in','tomorrow','today','about','for','next','last','this','với','sáng','chiều','tối','ngày'].map(fold).includes(key(w,end)) && !lookup(w,end,weekdays) && !lookup(w,end,months)) end++
    } else if(/^\d+$/.test(first)) {
      end=j+1
      while(end<w.length && (capital(w[end].text) || street.has(key(w,end)))) end++
      if(end===j+1) continue
      const otherHour=w.some((t,n)=>(n<j||n>=end) && /^\d+$/.test(t.key) && (['am','pm',':','h'].includes(key(w,n+1)) || ['at','@'].includes(key(w,n-1)) && !capital(w[n+1]?.text??'')))
      if(!w.slice(j,end).some(t=>street.has(t.key)) && !otherHour) continue
    } else if(w[j] && capital(w[j].text) && !w[j].opaque && months[first]===undefined && weekdays[first]===undefined) {
      end=j+1
      while(end<w.length && ((capital(w[end].text) && months[key(w,end)]===undefined && weekdays[key(w,end)]===undefined) || ['place','office'].includes(key(w,end)) || /^\d+$/.test(key(w,end)) && !w.slice(j,end).some(t=>/^\d+$/.test(t.key)) && ![':', 'h','am','pm','-'].includes(key(w,end+1)) && ![1,60].includes(units[key(w,end+1)]) && !lookup(w,end+1,months))) end++
    } else if(phrase(w,j,'localPlace')) end=phrase(w,j,'localPlace')
    if(end>j) {
      found.push(piece('place',i,end,w.slice(j,end).map(t=>t.text).join(' '),100))
      i=end-1
    }
  }
  return found
}
export function protectedNames(names: ReturnType<typeof readNames>, places: Piece[]): Piece[] {
  return names.reserved.filter(n=>!places.some(p=>overlaps(n,p)))
}
