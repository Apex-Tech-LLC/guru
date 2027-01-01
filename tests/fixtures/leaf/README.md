# Leaf engine reference data

`days.json` is the reference output for 42 days, and `cycles.json` the one for the long
cycles (identities, boundaries and coarse peaks). They come from the first design study.
Nothing makes them again: they are the reference now.
Both were produced in `America/Los_Angeles` for the explicitly supplied synthetic
chart in SPEC.md. Day/tide numerical comparisons always use that zone, even when
the test process starts elsewhere, and restore the process zone afterwards.
The annual distribution check exercises all fourteen seed-42 charts in each of
`America/Los_Angeles`, `Asia/Ho_Chi_Minh` and `Europe/London`, asserting the actual
clock offset after every switch. Strong/slow runs target ten days; steady runs
allow twelve. With the mandated formula, Ho Chi Minh City has an eleven-day slow
run and London a twelve-day slow run; these measured exceptions are retained
explicitly, as authorized by the parent. The longest steady run is eleven days.
Other calendar/DST workflows also run in separate processes for those three zones.

`sun.json` records four March 2026 dates in each of five cities from Timeanddate's
published sunrise/set tables. Each city retains its source URL. Values are local
civil clock times, including daylight saving. The tests compare actual instants,
not just the clock label. Retrieved 2026-12-31.

`almanac.json` records lunar dates, day names and lucky hours from the Việt Lịch
daily pages at `https://vietlich.com/am-lich/YYYY-MM-DD/`, 2026-01-01 through
2026-01-07. This covers all six day-branch pairs. The 2026-01-01 entry was also
checked against `https://lichngaylanh.vn/lich-am/ngay-1-thang-1-nam-2026`.
Retrieved 2026-12-31. The published values agree with SPEC.md's table.

Run the slice in a fresh process for each zone (PowerShell):

```powershell
$env:TZ = 'America/Los_Angeles' # repeat with Asia/Ho_Chi_Minh and Europe/London
npx vitest run tests/unit/sky.test.ts tests/unit/day.test.ts tests/unit/tide.test.ts tests/unit/cycles.test.ts tests/unit/milestones.test.ts tests/unit/together.test.ts tests/unit/finddate.test.ts tests/unit/almanac.test.ts tests/unit/track.test.ts --maxWorkers=2
```
