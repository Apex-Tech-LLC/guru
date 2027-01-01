import { describe, expect, it, vi } from 'vitest'
import { rememberError, reportPlace, reportText, type ReportContext } from '../../../src/lib/report'
import { SHEET_NAMES } from '../../../src/shell/sheets'
import { MemoryStorage } from '../data/helpers'

const details: ReportContext = {data:{profile:{name:'Sam Example',birth:{date:'1990-03-14'}},notes:['Remember the blue folder'],settings:{ai:{key:'private-key'},serverToken:'private-token'}}, storage:{read:'ok',write:'ok',bytes:1200}, userAgent:'Mozilla/5.0 (Windows NT 10.0) Chrome/143.0.0.0 Safari/537.36',standalone:false,online:true,assetsUrl:'https://private.example/guru/assets/'}
const messageOf = (message: string, data: unknown = details.data) => reportText('people/person-private-id',new TypeError(message),{...details,data}).split('\n')[2]
describe('a report somebody can safely send', () => {
  it('keeps known browser errors and rejects private or unexpected words', () => {
    for (const message of [
      "Cannot read properties of null (reading 'sign')", "Cannot read properties of undefined (reading 'sign')", 'x is not a function', 'x is not defined',
      "null is not an object (evaluating 'a.b')", "undefined is not an object (evaluating 'a.b')", "Can't find variable: x", 'can\'t access property "x", a is null',
      "Invalid time value", "Invalid array length", "x is not iterable", "Cannot access 'x' before initialization", "Assignment to constant variable.", "Cannot convert undefined or null to object", "Cannot destructure property 'x' of 'y' as it is undefined.", "The node to be removed is not a child of this node.", "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.", "A part of GURU did not load.",
      'too much recursion', 'Maximum call stack size exceeded',
    ]) expect(messageOf(message,null)).toBe('TypeError: ' + message)
    for (const message of ['Sam Example is missing', 'Remember the blue folder', 'Birthday 1990-03-14', "Cannot read properties of null (reading 'Sam')", 'x is not a function\nprivate-token', 'x is not a function https://private.example']) expect(messageOf(message)).toBe('TypeError')
    expect(messageOf("Cannot read properties of null (reading 'sign')",{name:'Sign'})).toBe('TypeError')
    expect(messageOf('x is not a function',{note:'The function went wrong'})).toBe('TypeError')
    expect(messageOf("Cannot read properties of null (reading 'map')",{note:'Roadmap'})).toBe("TypeError: Cannot read properties of null (reading 'map')")
    expect(messageOf("Cannot read properties of null (reading 'map')",{note:'The map'})).toBe('TypeError')
    expect(messageOf('Minified React error #310; visit https://react.dev/errors/310 for the full message or use the non-minified dev environment for full errors and additional helpful warnings.',null)).toBe('TypeError: Minified React error #310')
    expect(messageOf('Minified React error #310; visit https://react.dev/errors/310?args[]=Sam for the full message or use the non-minified dev environment for full errors and additional helpful warnings.')).toBe('TypeError')
  })
  it('prints five lines with three code places and no address, identifier, note, birthday or token', () => {
    const error = new TypeError("Cannot read properties of null (reading 'sign')")
    error.stack = `TypeError: secret\n at x (https://private.example/guru/assets/Plan-DdHqoWxj.js:12:4)\n at https://foreign.example/guru/assets/Plan-DdHqoWxj.js:99:1\n at f (chrome-extension://extension-id/People-secret.js:1:2)\n at https://private.example/guru/assets/NoteSheet-gSO2GoyV.js:32:8\n at App (https://private.example/guru/assets/day-DU-TmODu.js:3:4)\n at https://private.example/guru/assets/index-D4q2sU4X.js:4:5`
    const text = reportText('#/people/person-private-id?sheet=note:note-private-id',error,details)
    expect(text.split('\n')).toHaveLength(5)
    expect(text).toContain('Plan-DdHqoWxj.js:12:4, NoteSheet-gSO2GoyV.js:32:8, day-DU-TmODu.js:3:4')
    expect(text).toContain('Note, sheet')
    expect(text).toContain('Chrome on Windows; browser tab; online; storage ok, ok, 1200 bytes')
    for (const word of ['https:', 'private.example', 'person-private-id', 'note-private-id', 'extension-id','Sam','1990','blue folder','private-key','private-token']) expect(text).not.toContain(word)
    expect(reportText('me',{name:'Sam Example',message:'secret',stack:'secret'},details).split('\n')[2]).toBe('Error')
  })
  it('keeps app asset places in Chrome, Safari and Firefox even when a note says plan', () => {
    // Filenames from dist/assets; shared chunks are code too.
    const files = ['Plan-DdHqoWxj.js','NoteSheet-gSO2GoyV.js','day-DU-TmODu.js','plan-CTBkn7Tc.js']
    for (const browser of ['chrome','safari','firefox']) for (const file of files) {
      const address = details.assetsUrl + file + ':12:34'
      const frame = browser === 'chrome' ? ` at x (${address})` : browser === 'safari' ? `x@${address}` : `x/<@${address}`
      const stack = `${browser === 'chrome' ? 'TypeError: x is not a function\n' : ''}${frame}\n at x (moz-extension://private/${file}:1:2)\n at x (https://foreign.example/guru/assets/${file}:1:2)\n at https://private.example/guru/index.html:2:3\n at x (blob:https://private.example/guru/assets/${file}:8:8)\n at eval (https://private.example/guru/assets/${file}:9:9)`
      expect(reportText('plan',{name:'TypeError',message:'x is not a function',stack},{...details,data:{note:'plan'}}).split('\n')[3]).toBe(file + ':12:34')
    }
  })
  it('names every screen and sheet without trusting an address or id', () => {
    for (const name of ['today','plan','people','ask','me','welcome']) expect(reportPlace('#/' + name + '/secret-id')).not.toContain('secret-id')
    expect(reportPlace('me')).toBe('Me')
    expect(reportPlace('#/people/secret-id')).toBe("People, a person's page")
    for (const name of SHEET_NAMES) expect(reportPlace('#/today?sheet=' + name + ':secret-id')).toMatch(/, sheet$/)
    expect(reportPlace('private/unknown')).toBe('GURU')
  })
  it('remembers finished places and checks the message against data added since the error', () => {
    const session = new MemoryStorage()
    vi.stubGlobal('sessionStorage',session);vi.stubGlobal('location',{href:'https://app.example/guru/'})
    try {
      const error = new TypeError('x is not a function')
      error.stack = 'TypeError: x is not a function\n at x (https://app.example/assets/plan-CTBkn7Tc.js:5:6)'
      rememberError(error)
      expect(JSON.parse(session.getItem('guru.last-error')!)).toEqual({kind:'TypeError',message:'x is not a function',places:['plan-CTBkn7Tc.js:5:6']})
      expect(reportText('plan',undefined,details).split('\n').slice(2,4)).toEqual(['TypeError: x is not a function','plan-CTBkn7Tc.js:5:6'])
      expect(reportText('plan',undefined,{...details,data:{note:'function'}}).split('\n').slice(2,4)).toEqual(['TypeError','plan-CTBkn7Tc.js:5:6'])
    } finally { vi.unstubAllGlobals() }
  })
})
