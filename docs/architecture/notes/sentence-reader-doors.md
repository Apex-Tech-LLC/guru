Sentence reader: meeting entry, time questions, and named people

The public facade in `src/engine/sentence.ts` exports three pure readers. `readSentence` produces meeting fields for `src/screens/meetings/MeetingSheet.tsx`. `readWhen` uses the calendar grammar in `src/engine/sentence/query.ts` to return a day or inclusive span; its optional backward direction comes from the input. `readPeople` returns known, unknown, and ambiguous identities through `src/engine/sentence/names.ts` without scheduling a meeting.

`src/engine/sentence/when.ts` retains the shared literal dates, weekday meeting rules, and named holidays. Both language tables supply vocabulary. Explicitly said days remain fixed when the hour selector exhausts the day's free slots. Multi-day query spans never carry a start moment.

The workflow checks are in `tests/unit/meetings/fourth.test.ts`, `tests/unit/meetings/when.test.ts`, and `tests/browser/meetings.mjs`. Existing architecture links were corrected to the current Leaf paths; the Ask screen remains a placeholder on this base.
