import * as e from './eng.mjs'
import { rawDay, dayIndex, hits, windows } from './tide.mjs'
const { astro } = e
const { bodyAt, jdFromDate, anglesAt, separation, NATURE } = astro
const TARGETS=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Ascendant','Midheaven']
const eff=(t,n,feel)=>{const a=NATURE[t]??0,b=NATURE[n]??0;return feel===0?a*.7+b*.3:feel*.65+a*.25+b*.1}
// Sunrise and sunset, good to about a minute (standard hour-angle formula on the Sun's true longitude)
export function sunTimes(day,lat,lon){const noon=new Date(day);noon.setHours(12,0,0,0);const jd=jdFromDate(noon);const L=bodyAt('Sun',jd).lon*Math.PI/180;const eps=23.4393*Math.PI/180;const dec=Math.asin(Math.sin(eps)*Math.sin(L));
  const ra=Math.atan2(Math.cos(eps)*Math.sin(L),Math.cos(L));const phi=lat*Math.PI/180;const cosH=(Math.sin(-.833*Math.PI/180)-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec));if(cosH<-1||cosH>1)return null;const H=Math.acos(cosH)*180/Math.PI/15
  // solar noon in UT: mean longitude minus right ascension gives the equation of time
  const n=jd-2451545;const Lm=((280.46646+.98564736*n)%360+360)%360;let eot=Lm-ra*180/Math.PI;eot=((eot+180)%360+360)%360-180;const noonUT=12-lon/15-eot/15
  const base=Date.UTC(noon.getUTCFullYear(),noon.getUTCMonth(),noon.getUTCDate());let nn=base+noonUT*3600e3;while(nn-noon.getTime()>12*3600e3)nn-=864e5;while(noon.getTime()-nn>12*3600e3)nn+=864e5
  return {rise:new Date(nn-H*3600e3),set:new Date(nn+H*3600e3)}}
const ORDER=['Saturn','Jupiter','Mars','Sun','Venus','Mercury','Moon'], DAYR=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']
export function hourRuler(t,lat,lon){const d=new Date(t);let s=sunTimes(d,lat,lon);if(!s)return null;let start,len,idx,wd
  if(t<s.rise){const y=new Date(d);y.setDate(y.getDate()-1);const p=sunTimes(y,lat,lon);start=p.set;len=(s.rise-p.set)/12;idx=12+Math.floor((t-start)/len);wd=y.getDay()}
  else if(t<s.set){start=s.rise;len=(s.set-s.rise)/12;idx=Math.floor((t-start)/len);wd=d.getDay()}
  else{const y=new Date(d);y.setDate(y.getDate()+1);const nx=sunTimes(y,lat,lon);start=s.set;len=(nx.rise-s.set)/12;idx=12+Math.floor((t-start)/len);wd=d.getDay()}
  return ORDER[(ORDER.indexOf(DAYR[wd])+idx)%7]}
const HOUR={Sun:.5,Moon:.15,Mercury:.35,Venus:1,Mars:-.7,Jupiter:1,Saturn:-.9}
export function tide2(natal,day,place,score=50,from=7,to=22,step=10,A=9,B=11){
  const targets=natal.points.filter(p=>TARGETS.includes(p.name)); const planets=targets.filter(p=>p.name!=='Ascendant'&&p.name!=='Midheaven')
  const out=[]; const base=50+(score-50)*.35; const N=[]
  for(let m=from*60-60;m<=to*60+60;m+=step){const t=new Date(day);t.setHours(0,m,0,0);const parts=[]
    const jd=jdFromDate(t);const moon=bodyAt('Moon',jd).lon;for(const x of hits(moon,'Moon',targets,.9))parts.push({k:'Moon',n:x.natal,type:x.type,v:eff('Moon',x.natal,x.feel)*13*x.close})
    if(place){const a=anglesAt(t,place.lat,place.lon);for(const [k,l,w] of [['Rising',a.asc,1],['Peak',a.mc,1],['Setting',(a.asc+180)%360,.65]])for(const p of planets){const sep=separation(l,p.lon);const g=Math.exp(-.5*(sep/9)**2);if(g>.02)parts.push({k,n:p.name,type:'conjunction',v:(NATURE[p.name]??0)*B*w*g})}
      parts.hour=hourRuler(t,place.lat,place.lon)}
    N.push({m,parts})}
  // hour rulers are steps; blend each over about 40 minutes so the curve has no cliffs
  const W=3; for(let i=0;i<N.length;i++){let v=0,w=0;for(let j=-W;j<=W;j++){const q=N[i+j];if(!q)continue;const g=Math.exp(-.5*(j/1.6)**2);v+=g*(HOUR[q.parts.hour]??0)*A;w+=g}
    const sum=N[i].parts.reduce((x,y)=>x+y.v,0)+v/w; const lvl=50+46*Math.tanh((base-50+sum)/46); if(N[i].m>=from*60&&N[i].m<=to*60)out.push({m:N[i].m,lvl,parts:[...N[i].parts,{k:'Hour',n:N[i].parts.hour,v:v/w}]})}
  return out}
const hm=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`
if(process.argv[2]==='test'){
  const s=sunTimes(new Date(2026,11,31),34.05,-118.24);console.log('LA 31 Dec rise/set',s.rise.toString().slice(16,21),s.set.toString().slice(16,21),'(almanac 06:58 / 16:53)')
  const c=astro.natalChart({date:'1988-07-20',time:'07:15',lat:10.82,lon:106.63,tz:'Asia/Ho_Chi_Minh'});const pl={lat:34.05,lon:-118.24}
  for(let k=0;k<9;k++){const d=new Date(2026,11,31+k);const di=dayIndex(c,d);const cu=tide2(c,d,pl,di.score);const w=windows(cu);console.log(d.toDateString(),String(di.score).padStart(2),'|',cu.filter((_,i)=>i%6===0).map(x=>x.lvl.toFixed(0)).join(' '),'| good',w.good.map(x=>`${hm(x.a)}-${hm(x.b)}(${x.lvl.toFixed(0)})`).join(' '),'| careful',w.bad.map(x=>`${hm(x.a)}-${hm(x.b)}(${x.lvl.toFixed(0)})`).join(' '))}
  // how much does the best window move from day to day?
  let same=0,n=0,prev;for(let k=0;k<60;k++){const d=new Date(2027,0,1+k);const cu=tide2(c,d,pl,50);const b=windows(cu).good[0];if(prev!==undefined){n++;if(Math.abs(b.pk-prev)<=40)same++}prev=b.pk}console.log('best window within 40 min of yesterday:',same,'of',n)
}
