const KEY=['sun','mon','tue','wed','thu','fri','sat'],PLN=["The Sun's day","The Moon's day","Mars's day","Mercury's day","Jupiter's day","Venus's day","Saturn's day"]
const WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MO=['January','February','March','April','May','June','July','August','September','October','November','December']
const by=k=>DAYS.find(d=>d.date===k)
const t12=m=>{let h=Math.floor(m/60),k=m%60;const ap=h>=12&&h<24?'pm':'am';h=h%12||12;return {s:h+(k?':'+String(k).padStart(2,'0'):''),ap}}
const rng=(a,b)=>{const x=t12(a),y=t12(b);return x.s+(x.ap!==y.ap?' '+x.ap:'')+' to '+y.s+' '+y.ap}
const near=(pts,m)=>pts.reduce((q,p)=>Math.abs(p[0]-m)<Math.abs(q[0]-m)?p:q)
const IC={share:'<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',plan:'<path d="M3 17c3 0 3-9 6-9s3 6 6 6 3-7 6-7"/><path d="M3 21h18"/>',people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5.200a3.500 3.500 0 0 1 0 6.600M18 14.500c2 .8 3.200 2.600 3.500 5.500"/>',ask:'<path d="M4 5h16v11H10l-4.500 4v-4H4z"/>',me:'<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3"/><path d="M12 3.500v5.500M12 15v5.500"/>',back:'<path d="M15 5l-7 7 7 7"/>',edit:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>',check:'<path d="M5 12.500l4.500 4.500L19 7.500"/>',down:'<path d="M6 9l6 6 6-6"/>',next:'<path d="M9 5l7 7-7 7"/>',search:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',send:'<path d="M12 19V5m0 0l-6 6m6-6l6 6"/>',phone:'<path d="M6 3h3l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3C10 21 3 14 3 6a3 3 0 0 1 3-3z"/>'}
const ic=n=>`<svg class="ic" viewBox="0 0 24 24">${IC[n]}</svg>`
let uid=0
function tide(d,now,{W=390,H=168,labels=true,cls='tide',on=true,second}={}){
  const id='h'+(uid++),x=m=>(m-420)/900*W,y=v=>30+(H-60)*(1-(v-8)/88),pts=d.curve
  const path=a=>a.map((p,i)=>(i?'L':'M')+x(p[0]).toFixed(1)+' '+y(p[1]).toFixed(1)).join(''),area=a=>path(a)+`L${x(a.at(-1)[0]).toFixed(1)} ${H-24}L${x(a[0][0]).toFixed(1)} ${H-24}Z`,seg=w=>pts.filter(p=>p[0]>=w.a&&p[0]<=w.b)
  const F=on?'#fff':'var(--accent)',g=d.good
  let s=`<svg class="${cls}" viewBox="0 0 ${W} ${H}" height="${H}"><defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="${F}" stroke-opacity=".6" stroke-width="1.7"/></pattern></defs><path d="${area(pts)}" fill="${F}" fill-opacity=".13"/>`
  g.slice(0,3).forEach((w,i)=>s+=`<path d="${area(seg(w))}" fill="${F}" fill-opacity="${i?.24:.42}"/>`)
  d.bad.slice(0,1).forEach(w=>s+=`<path d="${area(seg(w))}" fill="url(#${id})"/>`)
  s+=`<path d="${path(pts)}" fill="none" stroke="${F}" stroke-opacity=".92" stroke-width="2" stroke-linejoin="round"/>`
  if(second)s+=`<path d="${path(second)}" fill="none" stroke="${F}" stroke-opacity=".75" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>`
  if(g[0])s+=`<path d="${path(seg(g[0]))}" fill="none" stroke="${F}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
  s+=`<path d="M0 ${H-24}H${W}" stroke="${F}" stroke-opacity=".55"/>`
  if(labels)for(const h of [9,12,15,18,21])s+=`<text x="${x(h*60)}" y="${H-7}" fill="${on?'#fff':'var(--text-2)'}" font-size="12.5" text-anchor="middle">${t12(h*60).s}${h===9||h===12?' '+t12(h*60).ap:''}</text>`
  if(labels&&g[0]){const p=near(pts,g[0].pk);s+=`<text x="${Math.min(W-34,Math.max(34,x(p[0])))}" y="${y(p[1])-12}" fill="${F}" font-size="13.5" font-weight="600" text-anchor="middle">Best</text>`}
  if(now!=null){const p=near(pts,now);s+=`<path d="M${x(p[0])} ${y(p[1])}V${H-24}" stroke="${F}" stroke-width="1.5"/><circle cx="${x(p[0])}" cy="${y(p[1])}" r="7" fill="${F}" stroke="var(--ink)" stroke-width="3"/>`}
  return s+'</svg>'}
const tabs=(on,n=7)=>`<nav class="tabs">${[['Today',`<span class="tl">${n}</span>`],['Plan',ic('plan')],['People',ic('people')],['Ask',ic('ask')],['Me',ic('me')]].map(([t,i])=>`<a class="${t===on?'on':''}">${i}${t}</a>`).join('')}</nav>`
const frame=(day,theme,html,h)=>`<div data-theme="${theme}" style="display:contents"><div class="ph" data-day="${day}" ${h?`style="min-height:${h}px"`:''}>${html}</div></div>`
