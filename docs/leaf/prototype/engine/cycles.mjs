// Prototype: slow-planet cycles over a natal chart, as swells with start, exact peaks and end.
import * as e from './eng.mjs'
import fs from 'node:fs'
const {natalChart,bodyAt,jdFromDate,separation}=e.astro
export const SLOW={Jupiter:3,Saturn:2.5,Uranus:2,Neptune:1.6,Pluto:1.6}
const ANG={conjunction:0,sextile:60,square:90,trine:120,opposition:180}
const PTS=['Sun','Moon','Mercury','Venus','Mars','Ascendant','Midheaven']
export function cycles(chart,from,to,{gap=150,step=3}={}){
  const j0=jdFromDate(from),j1=jdFromDate(to),out=[];
  for(const b in SLOW){const lim=SLOW[b];const S=[];for(let j=j0-400;j<=j1+400;j+=step)S.push([j,bodyAt(b,j).lon])
    for(const p of chart.points.filter(p=>PTS.includes(p.name)))for(const a in ANG){
      const orb=S.map(([j,l])=>[j,Math.abs(separation(l,p.lon)-ANG[a])])
      let cur=null;const runs=[];for(const [j,o] of orb){if(o<=lim){if(cur&&j-cur.end<=gap){cur.end=j}else{cur={start:j,end:j,pts:[]};runs.push(cur)}cur.pts.push([j,1-o/lim])}}
      for(const r of runs){if(r.end<j0||r.start>j1)continue
        const peaks=[];for(let i=1;i<r.pts.length-1;i++){const [x,y,z]=[r.pts[i-1],r.pts[i],r.pts[i+1]];if(y[1]>=x[1]&&y[1]>z[1]&&y[1]>.35)peaks.push(y)}
        if(!peaks.length)continue
        out.push({body:b,point:p.name,aspect:a,start:r.start,end:r.end,peaks,pts:r.pts})}}}
  return out}
const d=j=>new Date((j-2440587.5)*864e5).toISOString().slice(0,10)
if(process.argv[2]==='test'){
const c=natalChart({date:'1988-07-20',time:'07:15',lat:10.82,lon:106.63,tz:'Asia/Ho_Chi_Minh'})
console.log(c.points.map(p=>p.name+' '+p.sign+' '+p.degree.toFixed(1)+' h'+p.house).join(', '))
const t=performance.now();const cy=cycles(c,new Date(2026,11,31),new Date(2027,11,31));console.log('ms',(performance.now()-t).toFixed(0),cy.length)
for(const x of cy.sort((a,b)=>a.start-b.start))console.log(x.body.padEnd(8),x.aspect.padEnd(12),x.point.padEnd(10),d(x.start),'->',d(x.end),'peaks',x.peaks.map(p=>d(p[0])+'('+p[1].toFixed(2)+')').join(' '))
fs.writeFileSync('cycles.js','window.CYCLES='+JSON.stringify(cy.map(x=>({body:x.body,point:x.point,aspect:x.aspect,start:d(x.start),end:d(x.end),peaks:x.peaks.map(p=>d(p[0])),pts:x.pts.map(p=>[d(p[0]),+p[1].toFixed(2)])}))))
}
