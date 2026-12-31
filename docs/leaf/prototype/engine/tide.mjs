// Prototype of the new day + hour model (planning aid; the real one is built in the repo).
import * as e from './eng.mjs'
const { astro } = e
const { bodyAt, jdFromDate, anglesAt, separation, ASPECTS, NATURE } = astro
const TARGETS=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Ascendant','Midheaven']
const FAST={Moon:9,Sun:4.5,Mercury:4.5,Venus:5.5,Mars:5}, SLOW={Jupiter:4,Saturn:4}
const eff=(t,n,feel)=>{const a=NATURE[t]??0,b=NATURE[n]??0;return feel===0?a*.7+b*.3:feel*.65+a*.25+b*.1}
const cos2=x=>x>=1?0:Math.cos(Math.PI/2*x)**2
export function hits(lon,name,targets,orbScale){const out=[];for(const t of targets){const sep=separation(lon,t.lon);for(const r of ASPECTS){const lim=r.orb*orbScale;const o=Math.abs(sep-r.angle);if(o<lim){out.push({transit:name,natal:t.name,type:r.type,orb:o,close:cos2(o/lim),feel:r.feel});break}}}return out}
export function rawDay(natal,day){
  const targets=natal.points.filter(p=>TARGETS.includes(p.name)); let s=0; const f=[]
  // Moon moves 13 degrees a day: read it at 9:00, 13:00 and 18:00 and average, so a day is judged by its waking hours
  for(const h of [9,13,18]){const d=new Date(day);d.setHours(h,0,0,0);const m=bodyAt('Moon',jdFromDate(d)).lon;for(const x of hits(m,'Moon',targets,1)){const v=eff('Moon',x.natal,x.feel)*FAST.Moon*x.close/1.6;s+=v;f.push({...x,effect:v})}}
  const noon=new Date(day);noon.setHours(12,0,0,0);const jd=jdFromDate(noon)
  for(const [n,w] of Object.entries({...FAST,...SLOW})){if(n==='Moon')continue;const b=bodyAt(n,jd);for(const x of hits(b.lon,n,targets,1)){const v=eff(n,x.natal,x.feel)*w*x.close;s+=v;f.push({...x,effect:v})}
    if(n==='Mercury'&&b.speed<0){s-=2.5;f.push({transit:'Mercury',natal:'retrograde',type:'retrograde',effect:-2.5})}}
  return {s,f}
}
export function dayIndex(natal,day,span=30){const v=[];for(let k=-span;k<=span;k++){const d=new Date(day);d.setDate(d.getDate()+k);v.push(rawDay(natal,d).s)}const m=v.reduce((a,b)=>a+b)/v.length;const sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length)||1;const r=rawDay(natal,day);const z=(r.s-m)/Math.max(sd,3);return {score:Math.round(Math.max(4,Math.min(97,50+15*z))),z,raw:r.s,factors:r.f}}
export function tide(natal,day,place,score=50,from=6,to=23,step=10){
  const targets=natal.points.filter(p=>TARGETS.includes(p.name)); const planets=targets.filter(p=>p.name!=='Ascendant'&&p.name!=='Midheaven')
  const out=[]; const base=50+(score-50)*.35
  for(let m=from*60;m<=to*60;m+=step){const t=new Date(day);t.setHours(0,m,0,0);const jd=jdFromDate(t);const parts=[]
    const moon=bodyAt('Moon',jd).lon;for(const x of hits(moon,'Moon',targets,.9)){parts.push({k:'Moon',n:x.natal,type:x.type,v:eff('Moon',x.natal,x.feel)*13*x.close})}
    if(place){const a=anglesAt(t,place.lat,place.lon);for(const [k,l,w] of [['Rising',a.asc,1],['Peak',a.mc,1],['Setting',(a.asc+180)%360,.65]])for(const p of planets){const sep=separation(l,p.lon);const g=Math.exp(-.5*(sep/9)**2);if(g>.02)parts.push({k,n:p.name,type:'conjunction',v:(NATURE[p.name]??0)*17*w*g})}}
    const sum=parts.reduce((x,y)=>x+y.v,0);const lvl=50+46*Math.tanh((base-50+sum)/46);out.push({m,lvl,parts})}
  return out}
export function windows(curve,step=10){
  const mean=curve.reduce((a,c)=>a+c.lvl,0)/curve.length
  const ext=[];for(let i=0;i<curve.length;i++){const l=curve[i-1]?.lvl??-1e9*0+curve[i].lvl,r=curve[i+1]?.lvl??curve[i].lvl;if(curve[i].lvl>=l&&curve[i].lvl>=r)ext.push({i,hi:true});if(curve[i].lvl<=l&&curve[i].lvl<=r)ext.push({i,hi:false})}
  const grow=(i,hi)=>{const pk=curve[i].lvl,lim=hi?pk-Math.max(3,(pk-mean)*.4):pk+Math.max(3,(mean-pk)*.4);let a=i,b=i;while((b-a)*step<120){const la=a>0?curve[a-1].lvl:null,rb=b<curve.length-1?curve[b+1].lvl:null;const okA=la!==null&&(hi?la>=lim:la<=lim),okB=rb!==null&&(hi?rb>=lim:rb<=lim);if(!okA&&!okB)break;if(okA&&(!okB||(hi?la>=rb:la<=rb)))a--;else b++}return {a:curve[a].m,b:curve[b].m,pk:curve[i].m,lvl:pk}}
  const good=[],bad=[];for(const x of ext.filter(x=>x.hi).sort((p,q)=>curve[q.i].lvl-curve[p.i].lvl)){const w=grow(x.i,true);if(w.b-w.a<30||w.lvl<mean+3)continue;if(good.every(g=>w.b<=g.a-30||w.a>=g.b+30))good.push(w);if(good.length===3)break}
  for(const x of ext.filter(x=>!x.hi).sort((p,q)=>curve[p.i].lvl-curve[q.i].lvl)){const w=grow(x.i,false);if(w.b-w.a<30||w.lvl>mean-3)continue;if(bad.every(g=>w.b<=g.a-30||w.a>=g.b+30))bad.push(w);if(bad.length===2)break}
  return {mean,good,bad}}
const hm=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`
if(process.argv[2]==='test'){
  function rnd(seed){ return ()=> (seed = (seed*1664525+1013904223)>>>0)/2**32 } const r=rnd(42)
  const places=[[10.82,106.63,'Asia/Ho_Chi_Minh'],[34.05,-118.24,'America/Los_Angeles'],[51.5,-0.12,'Europe/London'],[40.7,-74,'America/New_York']]
  const rows=[]; const t0=performance.now()
  for(let i=0;i<14;i++){const y=1955+Math.floor(r()*50),mo=1+Math.floor(r()*12),d=1+Math.floor(r()*28),hh=Math.floor(r()*24),mm=Math.floor(r()*60);const [lat,lon,tz]=places[i%4]
    const c=astro.natalChart({date:`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`,time:`${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`,lat,lon,tz})
    const raw=[];for(let k=-30;k<395;k++)raw.push(rawDay(c,new Date(2027,0,1+k)).s)
    const q={strong:0,steady:0,slow:0};let cur,run=0;const best={strong:0,slow:0,steady:0};let lo=99,hi=0
    for(let k=30;k<395;k++){const v=raw.slice(k-30,k+31);const m=v.reduce((a,b)=>a+b)/61;const sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/61);const s=50+15*(raw[k]-m)/Math.max(sd,3);lo=Math.min(lo,s);hi=Math.max(hi,s);const l=s>=60?'strong':s<=41?'slow':'steady';q[l]++;if(l===cur)run++;else{cur=l;run=1}best[l]=Math.max(best[l],run)}
    let ng=0,nb=0,rng=0;for(let k=0;k<60;k++){const cu=tide(c,new Date(2027,0,1+k),{lat,lon});const w=windows(cu);ng+=w.good.length;nb+=w.bad.length;rng+=Math.max(...cu.map(x=>x.lvl))-Math.min(...cu.map(x=>x.lvl))}
    rows.push({birth:`${y}-${mo}-${d}`,...q,runS:best.strong,runL:best.slow,runSt:best.steady,lo:lo.toFixed(0),hi:hi.toFixed(0),goodPerDay:(ng/60).toFixed(1),badPerDay:(nb/60).toFixed(1),range:(rng/60).toFixed(0)})}
  console.table(rows);console.log('ms',(performance.now()-t0).toFixed(0))
  const c=astro.natalChart({date:'1988-07-20',time:'07:15',lat:10.82,lon:106.63,tz:'Asia/Ho_Chi_Minh'});const pl={lat:10.82,lon:106.63}
  for(let k=0;k<7;k++){const d=new Date(2026,11,31+k);const di=dayIndex(c,d);const cu=tide(c,d,pl,di.score);const w=windows(cu);console.log(d.toDateString(),di.score,'|',cu.filter((_,i)=>i%6===0).map(x=>x.lvl.toFixed(0)).join(' '),'| good',w.good.map(x=>`${hm(x.a)}-${hm(x.b)}(${x.lvl.toFixed(0)})`).join(' '),'| careful',w.bad.map(x=>`${hm(x.a)}-${hm(x.b)}(${x.lvl.toFixed(0)})`).join(' '))}
}
