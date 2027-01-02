Your own notes and reminders: one row, one sheet, one word

Everything still to do is a "reminder" on screen. `src/reading/todo.ts` reads it three ways: `toDo` (Today: due or late, plus what was ticked today, five rows and a count of the rest), `dueOn` (another day) and `mine` (the sheet `mine`: open, own notes, the last twenty done; ticked ids passed in `keep` stay in place until the sheet closes). `src/screens/people/ToDoItem.tsx` is the only row that shows a reminder, on Today, a person's page and the sheet.

`src/screens/people/FollowUpSheet.tsx` and `NoteSheet.tsx` write for nobody (own) or a person, through `Whose` in `own.tsx`. `useLeave` brings back `mine` when a sheet was opened from it (`from: 'mine'`); it calls `openSheet` after `close`, because `closeSheet` goes back in history one step later. Cards of Ask open both sheets with `card` (the place of the card, never its words) and settle the card after a successful save.

An hour on a reminder is shown as the end of its line (`marksOf`), and the 30-day file writes it as a 15-minute event with an alarm at its start (`reminderItem` in `src/engine/calendarPlan.ts`); the switch "Put it in my calendar too" uses the same function through `addTo`.
