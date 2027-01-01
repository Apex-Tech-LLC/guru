import { describe, expect, it } from 'vitest'
import { reportPlace, reportText, type ReportContext } from '../../../src/lib/report'
import { SHEET_NAMES } from '../../../src/shell/sheets'

const details: ReportContext = {data:{profile:{name:'Sam Example',birth:{date:'1990-03-14'}},notes:['Remember the blue folder'],settings:{ai:{key:'private-key'},serverToken:'private-token'}}, storage:{read:'ok',write:'ok',bytes:1200}, userAgent:'Mozilla/5.0 (Windows NT 10.0) Chrome/143.0.0.0 Safari/537.36',standalone:false,online:true}
const messageOf = (message: string, data: unknown = details.data) => reportText('people/person-private-id',new TypeError(message),{...details,data}).split('\n')[2]
describe('a report somebody can safely send', () => {
  it('keeps known browser errors and rejects private or unexpected words', () => {
    for (const message of [
      "Cannot read properties of null (reading 'sign')", "Cannot read properties of undefined (reading 'sign')", 'x is not a function', 'x is not defined',
      "null is not an object (evaluating 'a.b')", "undefined is not an object (evaluating 'a.b')", "Can't find variable: x", 'can\'t access property "x", a is null',
      'too much recursion', 'Maximum call stack size exceeded',
    ]) expect(messageOf(message)).toBe('TypeError: ' + message)
    for (const message of ['Sam Example is missing', 'Remember the blue folder', 'Birthday 1990-03-14', "Cannot read properties of null (reading 'Sam')", 'x is not a function\nprivate-token', 'x is not a function https://private.example']) expect(messageOf(message)).toBe('TypeError')
    expect(messageOf("Cannot read properties of null (reading 'sign')",{name:'Sign'})).toBe('TypeError')
    expect(messageOf('x is not a function',{note:'The function went wrong'})).toBe('TypeError')
    expect(messageOf('Minified React error #310; visit https://react.dev/errors/310 for the full message or use the non-minified dev environment for full errors and additional helpful warnings.',null)).toBe('TypeError: Minified React error #310')
    expect(messageOf('Minified React error #310; visit https://react.dev/errors/310?args[]=Sam for the full message or use the non-minified dev environment for full errors and additional helpful warnings.')).toBe('TypeError')
  })
  it('prints five lines with three code places and no address, identifier, note, birthday or token', () => {
    const error = new TypeError("Cannot read properties of null (reading 'sign')")
    error.stack = `TypeError: secret\n at x (https://private.example/guru/assets/People-AbCd1234.js:12:4)\n at https://private.example/assets/index-AbCd1234.js:32:8\n at f (chrome-extension://extension-id/People-secret.js:1:2)\n at App (https://private.example/assets/App.js:3:4)\n at https://private.example/assets/Me.js:4:5`
    const text = reportText('#/people/person-private-id?sheet=note:note-private-id',error,details)
    expect(text.split('\n')).toHaveLength(5)
    expect(text).toContain('People-AbCd1234.js:12:4, index-AbCd1234.js:32:8, App.js:3:4')
    expect(text).toContain('Note, sheet')
    expect(text).toContain('Chrome on Windows; browser tab; online; storage ok, ok, 1200 bytes')
    for (const word of ['https:', 'private.example', 'person-private-id', 'note-private-id', 'extension-id','Sam','1990','blue folder','private-key','private-token']) expect(text).not.toContain(word)
    expect(reportText('me',{name:'Sam Example',message:'secret',stack:'secret'},details).split('\n')[2]).toBe('Error')
  })
  it('names every screen and sheet without trusting an address or id', () => {
    for (const name of ['today','plan','people','ask','me','welcome']) expect(reportPlace('#/' + name + '/secret-id')).not.toContain('secret-id')
    expect(reportPlace('me')).toBe('Me')
    expect(reportPlace('#/people/secret-id')).toBe("People, a person's page")
    for (const name of SHEET_NAMES) expect(reportPlace('#/today?sheet=' + name + ':secret-id')).toMatch(/, sheet$/)
    expect(reportPlace('private/unknown')).toBe('GURU')
  })
})
