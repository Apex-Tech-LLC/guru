const { buildSync } = require('esbuild');
const entry = String.raw`
const { samplePeople, sampleMeetings, sampleExtras } = require('../../../src/engine/sample.ts');
const { isoDate, addDays, daysBetween } = require('../../../src/engine/dates.ts');
const runs = [4, 7, 9, 10].map(day => {
  const now = new Date(2027, 0, day, 12), people = samplePeople(now), meetings = sampleMeetings(now), extras = sampleExtras(now);
  const work = meetings.filter(m => m.attendeeIds.some(id => ['boss', 'coworker', 'client', 'investor'].includes(people.find(p => p.id === id).role)));
  return { day: isoDate(now), workWeekends: work.filter(m => new Date(m.start).getDay() % 6 === 0).map(m => m.id), dinnerDays: meetings.filter(m => m.title === 'Dinner with Linh').map(m => new Date(m.start).getDay()), firstHour: new Date(meetings[0].start).getHours(), todayRated: extras.pulses.some(p => p.date === isoDate(now)), firstPulse: extras.pulses[0].date, yesterday: isoDate(addDays(now, -1)), historySpan: Math.max(...meetings.map(m => daysBetween(new Date(m.start), now))) };
});
console.log(JSON.stringify(runs));
`;
const bundled = buildSync({
  stdin: { contents: entry, resolveDir: __dirname, sourcefile: 'sample-fixture-entry.cjs' },
  bundle: true, platform: 'node', format: 'cjs', target: 'node22', write: false,
  define: { 'import.meta.env.BASE_URL': '"/"' },
});
module._compile(bundled.outputFiles[0].text, __filename);
