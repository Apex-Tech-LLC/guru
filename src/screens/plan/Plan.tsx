import { useEffect } from 'react'
import { Bar, Button, Segmented } from '../../parts'
import { goTo, type ScreenProps } from '../../router'
import { openSheet } from '../../lib/sheet'
import { useNow } from '../../lib/now'
import { formatOf } from '../../lib/format'
import { useApp } from '../../state/store'
import type { Horizon } from '../../types'
import { changeSpan, spanAddress, spanDate } from './span'
import Week from './Week'
import Month from './Month'
import Year from './Year'
import Life from './Life'
import '../../styles/screens/plan.css'

export default function Plan({ route }: ScreenProps<'plan'>) {
  const data = useApp(),
    now = useNow(),
    weekStart = formatOf(data.settings).weekStart
  const day = spanDate(route.span, route.at, now, weekStart),
    at = spanAddress(route.span, day, now, weekStart)
  useEffect(() => {
    if (route.at !== at) goTo({ ...route, at }, { replace: true })
  }, [route.span, route.at, at])
  const props = { data, now, day, weekStart }
  return (
    <>
      <Bar
        title="Plan"
        end={
          <Button
            kind="quiet"
            size="s"
            icon="search"
            onClick={() => openSheet('find-day')}
          >
            Find a day
          </Button>
        }
      />
      <div className="g-view is-two">
        <div className="g-full">
          <Segmented
            label="Plan span"
            value={route.span}
            options={(['week', 'month', 'year', 'life'] as const).map(
              (value) => ({
                value,
                label: value[0].toUpperCase() + value.slice(1),
              }),
            )}
            onChange={(span) =>
              goTo(
                {
                  name: 'plan',
                  span: span as Horizon,
                  at: changeSpan(
                    route.span,
                    span as Horizon,
                    day,
                    now,
                    weekStart,
                  ),
                },
                { replace: true },
              )
            }
          />
        </div>
        {route.span === 'week' ? (
          <Week {...props} />
        ) : route.span === 'month' ? (
          <Month {...props} />
        ) : route.span === 'year' ? (
          <Year {...props} />
        ) : (
          <Life {...props} />
        )}
      </div>
    </>
  )
}
