import { lazy, Suspense, useEffect, useRef } from 'react'
import { Wave } from '../../parts'
import { goTo, useMovement, type ScreenProps } from '../../router'
import { useApp } from '../../state/store'
import { useSheet } from '../../lib/sheet'
import { useBeta } from '../../state/store'
import { datePage, finishWelcome, moveStep } from './WelcomeParts'
import '../../styles/screens/welcome.css'

const steps = {
  1: lazy(() => import('./StepBirth')), 2: lazy(() => import('./StepTime')), 3: lazy(() => import('./StepSees')),
  4: lazy(() => import('./StepHere')), 5: lazy(() => import('./StepPerson')), 6: lazy(() => import('./StepMorning')),
  find: lazy(() => import('./StepFind')),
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
  const Step = steps[route.step]
  if (beta.onboarded && !route.edit && returning) return null
  return <Suspense fallback={<div className="g-loading" role="status" aria-label="Loading"><Wave /></div>}><Step key={`${route.step}/${route.edit}`} route={route} day={day} next={next} back={back} /></Suspense>
}
