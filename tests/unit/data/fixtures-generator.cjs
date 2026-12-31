// Fixtures written by the version 1 store at b0bed2decccc53b18d8ca9fd5d0f4d08c8ad2daf; all records are made up.
const fs = require('node:fs'); const cp = require('node:child_process'); const ts = require('typescript');
const source = cp.execFileSync('git', ['show', 'b0bed2decccc53b18d8ca9fd5d0f4d08c8ad2daf:src/state/store.ts'], {encoding:'utf8'});
const js = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const values = new Map(); const storage = {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
const exportsObject={}; new Function('exports','require','localStorage',js)(exportsObject,()=>({}),storage);
const fixtures='tests/unit/data/fixtures'; fs.mkdirSync(fixtures,{recursive:true});
function build(count, notes, chat) {
  let n=0;
  const people=Array.from({length:count},(_,i)=>({id:`fixture-person-${i}`,name:`Made Up ${i}`,role:'friend',circle:'active',notes:Array.from({length:Math.floor(notes/count)+(i<notes%count?1:0)},()=>({id:`fixture-note-${n++}`,at:'2026-01-01T12:00:00Z',text:'A made-up note for the storage fixture.'})),manual:[],createdAt:'2026-01-01T12:00:00Z',birth:{date:'1990-03-14',dateTier:'verified',timeTier:'not_public',placeTier:'not_public'}}));
  const data={...exportsObject.emptyData(),profile:{name:'Made Up Example',birth:{date:'1990-03-14',dateTier:'verified',timeTier:'not_public',placeTier:'not_public'}},people,chat:Array.from({length:chat},(_,i)=>({id:`fixture-chat-${i}`,from:i%2?'guru':'user',text:`Made-up message ${i}`,at:'2026-01-01T12:00:00Z'}))};
  exportsObject.setData(()=>data); return values.get('guru.data.v1');
}
const small=build(2,4,4),large=build(300,2000,200);
fs.writeFileSync(`${fixtures}/v1-small.json`,small);fs.writeFileSync(`${fixtures}/v1-large.json`,large);
const bad=[d=>d.people.push(null),d=>d.people[0].notes=null,d=>d.people[0].manual=42,d=>d.people[0].circle='unknown',d=>d.settings=null,d=>d.profile.birth.time='not a time',d=>d.people[0].birth.place={name:'Missing coordinates'},d=>d.meetings=[null,{id:'bad-meeting',start:'not a moment',minutes:-2,attendeeIds:null}],d=>d.chat[0].cards=[null,{type:'facts',data:{kept:'yes'}}],d=>d.people[0].notes.push({id:'damaged-note',at:null,text:{precious:'original text'}})];
bad.forEach((damage,i)=>{const d=JSON.parse(small);damage(d);fs.writeFileSync(`${fixtures}/v1-damaged-${i+1}.json`,JSON.stringify(d));});
fs.writeFileSync(`${fixtures}/half-written.json`,small.slice(0,113));fs.writeFileSync(`${fixtures}/future.json`,JSON.stringify({...JSON.parse(small),version:99,futureField:'Keep this too'}));
console.log(JSON.stringify({small:Buffer.byteLength(small),large:Buffer.byteLength(large)}));
