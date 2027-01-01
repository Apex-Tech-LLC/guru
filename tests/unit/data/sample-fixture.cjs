const fs = require('node:fs'), ts = require('typescript');
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file);
const { samplePeople, sampleMeetings, sampleExtras } = require('../../../src/engine/sample.ts');
const { isoDate, addDays, daysBetween } = require('../../../src/engine/dates.ts');
const runs = [4, 7, 9, 10].map(day => {
  const now = new Date(2027, 0, day, 12), people = samplePeople(now), meetings = sampleMeetings(now), extras = sampleExtras(now);
  const work = meetings.filter(m => m.attendeeIds.some(id => ['boss', 'coworker', 'client', 'investor'].includes(people.find(p => p.id === id).role)));
  return { day: isoDate(now), workWeekends: work.filter(m => new Date(m.start).getDay() % 6 === 0).map(m => m.id), dinnerDays: meetings.filter(m => m.title === 'Dinner with Linh').map(m => new Date(m.start).getDay()), firstHour: new Date(meetings[0].start).getHours(), todayRated: extras.pulses.some(p => p.date === isoDate(now)), firstPulse: extras.pulses[0].date, yesterday: isoDate(addDays(now, -1)), historySpan: Math.max(...meetings.map(m => daysBetween(new Date(m.start), now))) };
});
console.log(JSON.stringify(runs));
