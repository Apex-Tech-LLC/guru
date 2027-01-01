import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createElement as h, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import * as P from '../../../src/parts'
import { data, dayAt } from '../../../src/kit/data'
import { readHTML, containsDrawing } from './html'

const library = readFileSync(
  new URL('../../../docs/leaf/prototype/lib.js', import.meta.url),
  'utf8',
)
const names =
  'ic moon tide sw cell mini mark kindtag wave busy ib btn link chip seg sec row rows chev doskip leaf tabs shell bar sheet ring answers legend dots check goal toggle fold form field group toast banner started input area select ICONS'.split(
    ' ',
  )
type Drawing = (...args: unknown[]) => string
const drawing = runInNewContext(`${library};\n({${names.join(',')}})`) as Record<
  string,
  Drawing | string
>
const call = (name: string, ...args: unknown[]) =>
  typeof drawing[name] === 'function'
    ? (drawing[name] as Drawing)(...args)
    : (drawing[name] as string)
const noop = () => {}
const options = (labels: string[]) => labels.map((label) => ({ value: label, label }))
const a = (title: string) => h(P.IconButton, { icon: 'plus', label: title })
const d = data.days[data.today],
  adapted = dayAt(data.today)
const leafPage = {
  ...adapted.page,
  children: h('div', {
    className: 'g-tide',
    'data-tide': d.date,
    role: 'slider',
    tabIndex: 0,
    'aria-label': `The hours of ${d.weekday}`,
  }),
}
const cases: [string, string, ReactNode][] = [
  ['wave', call('wave'), h(P.Wave)],
  ['busy', call('busy', 'Looking'), h(P.Button, { busy: true }, 'Looking')],
  ['ib', call('ib', 'edit', 'Edit'), h(P.IconButton, { icon: 'edit', label: 'Edit' })],
  [
    'btn',
    call('btn', 'Delete', 'is-line', 'trash'),
    h(P.Button, { kind: 'line', icon: 'trash' }, 'Delete'),
  ],
  ['link', call('link', 'Try another', 'redo'), h(P.LinkButton, { icon: 'redo' }, 'Try another')],
  ['chip', call('chip', 'Dana', true, 'search'), h(P.Chip, { on: true, icon: 'search' }, 'Dana')],
  [
    'seg',
    call('seg', ['Week', 'Month'], 'Week'),
    h(P.Segmented, {
      label: 'Period',
      value: 'Week',
      onChange: noop,
      options: options(['Week', 'Month']),
    }),
  ],
  [
    'sec',
    call('sec', 'Goals', '<p>Work</p>', { end: call('ib', 'plus', 'Add') }),
    h(P.Section, { title: 'Goals', end: a('Add'), children: h('p', null, 'Work') }),
  ],
  [
    'row',
    call('row', { title: 'Dana', sub: 'Boss', lead: call('mark', { key: 'mon', initials: 'DW' }) }),
    h(P.Row, {
      title: 'Dana',
      sub: 'Boss',
      lead: h(P.PersonMark, { face: { key: 'mon', initials: 'DW' } }),
    }),
  ],
  [
    'rows',
    call('rows', [call('row', { title: 'Dana' })]),
    h(P.Rows, null, h(P.Row, { title: 'Dana' })),
  ],
  ['chev', call('chev'), h(P.Icon, { name: 'right', small: true, className: 'g-chev' })],
  [
    'doskip',
    call('doskip', { do: ['Walk'], skip: ['Rush'] }),
    h(P.DoSkip, { do: ['Walk'], skip: ['Rush'] }),
  ],
  [
    'leaf',
    call('leaf', { ...d, next: null }, { lunar: true }),
    h(P.Leaf, { page: leafPage, title: 'Today' }),
  ],
  [
    'tabs',
    call('tabs', 'Today'),
    h(P.Tabs, {
      current: 'today',
      hrefs: { today: '#', plan: '#', people: '#', ask: '#', me: '#' },
    }),
  ],
  [
    'shell',
    call('shell', null, '<p>Content</p>'),
    h('div', { className: 'g-shell' }, h('main', { className: 'g-main' }, h('p', null, 'Content'))),
  ],
  [
    'bar',
    call('bar', 'Dana', call('ib', 'plus', 'Add'), true),
    h(P.Bar, { title: 'Dana', back: { label: 'Back', onClick: noop }, end: a('Add') }),
  ],
  [
    'sheet',
    call('sheet', 'Meeting', '<p>Contents</p>', call('btn', 'Save', 'is-wide')),
    h(P.Sheet, {
      title: 'Meeting',
      onClose: noop,
      foot: h(P.Button, { wide: true }, 'Save'),
      children: h('p', null, 'Contents'),
    }),
  ],
  ['ring', call('ring', 2), h(P.Ring, { value: 2 })],
  [
    'answers',
    call('answers', ['Well', 'Hard'], ['best', 'careful'], 0),
    h(P.Answers, {
      label: 'Rating',
      value: 'Well',
      onChange: noop,
      options: [
        { value: 'Well', label: 'Well', shape: 'best' },
        { value: 'Hard', label: 'Hard', shape: 'careful' },
      ],
    }),
  ],
  [
    'legend',
    `<div class="g-legend">${call('legend', [
      ['best', 'Best'],
      ['good', 'Good'],
    ])}</div>`,
    h(P.Legend, {
      items: [
        { kind: 'best', label: 'Best' },
        { kind: 'good', label: 'Good' },
      ],
    }),
  ],
  ['dots', call('dots', 2, 3), h(P.Dots, { done: 2, of: 3 })],
  ['check', call('check', 'Walk', true), h(P.Check, { label: 'Walk', on: true })],
  [
    'goal',
    call('goal', 'Walk', true, 'After lunch'),
    h(P.CheckRow, { title: 'Walk', on: true, onChange: noop, sub: 'After lunch' }),
  ],
  [
    'toggle',
    call('toggle', 'Before meetings', true),
    h(P.Switch, { label: 'Before meetings', on: true }),
  ],
  [
    'fold',
    call('fold', 'Go deeper', '<p>Inside</p>', true),
    h(P.Fold, { title: 'Go deeper', open: true }, h('p', null, 'Inside')),
  ],
  ['form', call('form', '<p>Form</p>'), h(P.Form, null, h('p', null, 'Form'))],
  [
    'field',
    call('field', 'Name', call('input', 'Kim'), 'Optional'),
    h(P.Field, {
      label: 'Name',
      hint: 'Optional',
      children: h(P.TextInput, { defaultValue: 'Kim', placeholder: '' }),
    }),
  ],
  [
    'group',
    call('group', 'Birthday', '<p>Choose</p>', 'Optional'),
    h(P.Group, { label: 'Birthday', hint: 'Optional', children: h('p', null, 'Choose') }),
  ],
  [
    'toast',
    call('toast', 'Removed', 'Undo', true),
    h(P.ToastMessage, { text: 'Removed', action: 'Undo', close: true }),
  ],
  [
    'banner',
    call('banner', 'Cannot save.', 'No space.', call('btn', 'Backup')),
    h(P.Banner, { title: 'Cannot save.', text: 'No space.', action: h(P.Button, null, 'Backup') }),
  ],
  ['started', call('started'), h(P.DraftNote, { onStartOver: noop })],
  [
    'input',
    call('input', 'Kim', 'Name'),
    h(P.TextInput, { defaultValue: 'Kim', placeholder: 'Name' }),
  ],
  [
    'area',
    call('area', 'Hi', 'Message', 'is-voice', 2),
    h(P.TextArea, { defaultValue: 'Hi', placeholder: 'Message', voice: true, rows: 2 }),
  ],
  ['select', call('select', 'They told me'), h(P.Select, null, h('option', null, 'They told me'))],
  ['kindtag', call('kindtag', 'best', 'Best hour'), h(P.KindTag, { kind: 'best' }, 'Best hour')],
  ['mini', call('mini', '2027-01-08', 'is-s'), h(P.MiniLeaf, { day: 'fri', number: 8, size: 's' })],
  [
    'mark',
    call('mark', { key: 'mon', initials: 'DW' }, 'is-l'),
    h(P.PersonMark, { face: { key: 'mon', initials: 'DW' }, size: 'l' }),
  ],
  ['cell', call('cell', 2), h(P.Cell, { level: 2 })],
]
describe('parts preserve the drawing contract', () => {
  it('leaves announcements to the host when a toast is hosted', () => {
    expect(
      renderToStaticMarkup(h(P.ToastMessage, { text: 'Saved', announce: false })),
    ).not.toContain('role=')
    expect(renderToStaticMarkup(h(P.ToastMessage, { text: 'Saved' }))).toContain('role="status"')
    expect(renderToStaticMarkup(h(P.ToastHost))).toContain('aria-live="polite"')
  })
  for (const [name, html, part] of cases)
    it(name, () => containsDrawing(readHTML(html), readHTML(renderToStaticMarkup(part))))
  for (const name of Object.keys(drawing.ICONS as unknown as object))
    it(`icon ${name}`, () =>
      containsDrawing(
        readHTML(call('ic', name)),
        readHTML(renderToStaticMarkup(h(P.Icon, { name: name as P.IconName }))),
      ))
  for (const kind of ['best', 'good', 'even', 'careful'] as const)
    it(`swatch ${kind}`, () =>
      containsDrawing(
        readHTML(call('sw', kind)),
        readHTML(renderToStaticMarkup(h(P.Swatch, { kind }))),
      ))
  for (const lit of [0, 0.25, 0.5, 0.75, 1])
    for (const waxing of [false, true])
      it(`moon ${lit} ${waxing}`, () =>
        containsDrawing(
          readHTML(call('moon', { lit, waxing })),
          readHTML(renderToStaticMarkup(h(P.Moon, { lit, waxing }))),
        ))
})
