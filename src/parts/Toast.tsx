import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Icon } from './icons'
export interface ToastOptions {action?:string;onAction?():void;stay?:boolean}
interface Message extends ToastOptions {text:string;id:number}
let short:Message|null=null, stay:Message|null=null, serial=0
const listeners=new Set<()=>void>()
const emit=()=>listeners.forEach(f=>f())
const snapshot=()=>short??stay
function dismiss(id:number){if(short?.id===id)short=null;if(stay?.id===id)stay=null;emit()}
export function toast(text:string,options:ToastOptions={}){const m={text,...options,id:++serial};if(options.stay)stay=m;else short=m;emit()}
export function ToastHost(){const m=useSyncExternalStore(f=>{listeners.add(f);return()=>{listeners.delete(f)}},snapshot,()=>null);const remaining=useRef(0),start=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null), pauses=useRef(new Set<string>());const pause=(why:string)=>{if(timer.current){clearTimeout(timer.current);timer.current=null;remaining.current-=Date.now()-start.current}pauses.current.add(why)};const resume=(why:string)=>{pauses.current.delete(why);if(m&&!m.stay&&!pauses.current.size&&timer.current===null){start.current=Date.now();timer.current=setTimeout(()=>dismiss(m.id),Math.max(0,remaining.current))}};useEffect(()=>{remaining.current=m?.action?8000:4000;pauses.current.clear();resume('reset');return()=>{if(timer.current)clearTimeout(timer.current);timer.current=null}},[m?.id]);return <div className="g-toast-host" aria-live="polite" aria-atomic="true">{m&&<div className="g-toast" role="status" onPointerEnter={()=>pause('pointer')} onPointerLeave={()=>resume('pointer')} onFocus={()=>pause('focus')} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))resume('focus')}}><span>{m.text}</span>{m.action&&<button type="button" onClick={()=>{m.onAction?.();dismiss(m.id)}}>{m.action}</button>}{m.stay&&<button type="button" className="g-toast-x" aria-label="Close" onClick={()=>dismiss(m.id)}><Icon name="cross" small/></button>}</div>}</div>}
