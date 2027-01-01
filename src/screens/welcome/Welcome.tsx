import { Suspense, useEffect, useRef } from 'react'
import { lazyPart } from '../../shell/lazy'
import { Wave } from '../../parts'
import { goTo, useMovement, type ScreenProps } from '../../router'
import { useApp } from '../../state/store'
import { useSheet } from '../../lib/sheet'
import { useBeta } from '../../state/store'
import { datePage, finishWelcome, moveStep } from './WelcomeParts'
import '../../styles/screens/welcome.css'

const steps = {
  1: lazyPart(() => import('./StepBirth')), 2: lazyPart(() => import('./StepTime')), 3: lazyPart(() => import('./StepSees')),
  4: lazyPart(() => import('./StepHere')), 5: lazyPart(() => import('./StepPerson')), 6: lazyPart(() => import('./StepMorning')),
  find: lazyPart(() => import('./StepFind')),
}
export default function Welcome({ route }: ScreenProps<'welcome'>) {
  const data = useApp(), birth = data.profile.sampleBirth ? null : data.profile.birth?.date
  const day = birth ? datePage(birth).day : 'blank'
  const returning = useMovement().kind === 'restore'
  const sheet = useSheet(), beta = useBeta(), restoring = useRef<typeof data | null>(null)
  useEffect(() => {
    if (restoring.current && data !== restoring.current && (data.profile.birth || data.people.length)) { restoring.current = null; finishWelcome(); return }
    if (sheet?.name === 'restore' && !restoring.current) restoring.current = data
    if (sheet?.name !== 'restore') restoring.current = null
  }, [data, sheet])
  useEffect(() => { if (beta.onboarded && !route.edit && returning) goTo({ name: 'today', date: null }, { replace: true }) }, [beta.onboarded, route.edit, returning])
  useEffect(() => { if (route.step === 3 && !birth) moveStep(4, route.edit, true) }, [route.step, route.edit, birth])
  const next = () => {
    if (route.edit) { goTo({ name: 'me' }); return }
    if (route.step === 6) { finishWelcome(); return }
    const n = route.step === 'find' ? 3 : route.step + 1
    moveStep(n === 3 && !birth ? 4 : n as 1, false)
  }
  const back = () => {
    if (route.edit) { goTo({ name: 'me' }); return }
    const n = route.step === 'find' ? 2 : route.step - 1
    moveStep(n === 3 && !birth ? 2 : Math.max(1, n) as 1, false)
  }
  useEffect(() => {
    const n = route.step === 'find' ? 3 : Math.min(6, route.step + 1) as 1
    void steps[n === 3 && !birth ? 4 : n].preload().catch(() => {})
    if (route.step === 2) void steps.find.preload().catch(() => {})
  }, [route.step, birth])
  const Step = steps[route.step].component
  if (beta.onboarded && !route.edit && returning) return null
  return <Suspense fallback={<div className="g-loading" role="status" aria-label="Loading"><Wave /></div>}><Step key={`${route.step}/${route.edit}`} route={route} day={day} next={next} back={back} /></Suspense>
}
