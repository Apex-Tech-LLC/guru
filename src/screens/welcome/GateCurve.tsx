import { useLayoutEffect, useRef, useState } from 'react'
import { curveSVG, type CurveDay } from '../../parts/curve'

// A fixed illustration, never a reading of the visitor's day.
const picture: CurveDay = {"from":420,"to":1320,"pts":[[420,51.1],[430,51.3],[440,50.3],[450,48.4],[460,45.9],[470,44.7],[480,45.5],[490,48.5],[500,52.8],[510,57.3],[520,60.6],[530,62.2],[540,62.7],[550,62.8],[560,63.4],[570,64.7],[580,66.3],[590,68],[600,69.3],[610,69.9],[620,69.7],[630,68.8],[640,67.1],[650,65.2],[660,63.5],[670,62],[680,60.6],[690,59.1],[700,56.7],[710,52.9],[720,48.3],[730,44.4],[740,42.8],[750,44.3],[760,49.1],[770,55.9],[780,62.5],[790,67.1],[800,69.2],[810,68.9],[820,67.1],[830,64.9],[840,63.8],[850,64.1],[860,65.6],[870,67.9],[880,70.2],[890,72.4],[900,74.4],[910,76.4],[920,78.6],[930,80.3],[940,81.1],[950,81.1],[960,80.1],[970,78],[980,75.2],[990,71.8],[1000,68],[1010,63.9],[1020,59.8],[1030,56.4],[1040,54.1],[1050,52.8],[1060,51.9],[1070,51.5],[1080,50.6],[1090,49.7],[1100,49.2],[1110,49.4],[1120,49.9],[1130,51.1],[1140,53.2],[1150,56.4],[1160,60.1],[1170,62.9],[1180,64],[1190,64.1],[1200,63],[1210,61],[1220,57.8],[1230,53.9],[1240,50.8],[1250,49.4],[1260,49.5],[1270,50.8],[1280,53.2],[1290,56.9],[1300,61.1],[1310,64.9],[1320,67.8]],"windows":[{"a":440,"b":490,"kind":"careful"},{"a":580,"b":640,"kind":"good"},{"a":720,"b":760,"kind":"careful"},{"a":790,"b":820,"kind":"good"},{"a":900,"b":980,"kind":"best"}]}
export default function GateCurve() {
  const node = useRef<HTMLDivElement>(null), [size, setSize] = useState({ W: 390, H: 184 })
  useLayoutEffect(() => {
    const measure = () => { const { clientWidth: W, clientHeight: H } = node.current!; setSize(before => before.W === W && before.H === H ? before : { W, H }) }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node.current!)
    return () => observer.disconnect()
  }, [])
  return <div ref={node} className="g-tide g-gate-c" aria-hidden="true" dangerouslySetInnerHTML={{ __html: curveSVG(picture, { ...size, labels: false, id: 'gate-picture' }) }} />
}
