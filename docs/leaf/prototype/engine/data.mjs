import * as e from './eng.mjs'
import { dayIndex, windows } from './tide.mjs'
import { tide2, hourRuler, sunTimes } from './tide2.mjs'
import fs from 'node:fs'
const c=e.astro.natalChart({date:'1988-07-20',time:'07:15',lat:10.82,lon:106.63,tz:'Asia/Ho_Chi_Minh'}); const pl={lat:34.05,lon:-118.24}
const days=[];for(let k=0;k<42;k++){const d=new Date(2026,11,28+k);const di=dayIndex(c,d);const cu=tide2(c,d,pl,di.score,7,22,10);const w=windows(cu);days.push({date:e.monthKey(d)+'-'+String(d.getDate()).padStart(2,'0'),wd:d.getDay(),score:di.score,curve:cu.map(x=>[x.m,+x.lvl.toFixed(1)]),good:w.good,bad:w.bad,mean:w.mean})}
fs.writeFileSync('data.js','window.DAYS='+JSON.stringify(days))
console.log(days.length, days.slice(0,11).map(d=>d.date+':'+d.score).join(' '))
