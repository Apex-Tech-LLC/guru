# How Ask works

The contract of `src/ask/`. SPEC 6.6 says what Ask is for and how it looks, this page says what every part does. The files in `tests/unit/ask/talks/` show it word for word: a question, what GURU understood, what it answers (section 11 explains how to read them). Where a talk file and this page differ, the talk file counts. The types stand in `src/ask/types.ts`, the cards in `src/types.ts` (`ChatCard`). Every example here is from the world of the tests: Sam in Los Angeles, Thursday 7 January 2027, 2:08 pm.

## 1. What Ask is

The fastest way to what GURU knows, and to writing something down in your own words. One line goes in. One to three sentences come back that answer exactly what was asked, a card where a card helps, and up to three next questions. The answer is there at once, without a server.

GURU never pretends to be a person, and it promises only what really happens. It understands some Vietnamese and answers in English.

## 2. From words to an answer

1. `understand(text, context)` turns the line into an `Understood`: what was meant, in plain values (`understand.ts`, its tables in `words.ts`).
2. `answer(understood, data, now, zone)` turns that into a `Reply`. One function answers each intent, in `answers/`. It never sees the typed line. Of the conversation it uses two things only: the draft that is still open (`openDraft(data)`, for `save`, `drop` and `change`), and which wording it used last.
3. `chat.ts` keeps the conversation, does what the reply's `act` says, and asks an AI service when there is a key (section 10).

`understand` goes through these steps, and the first one that fits wins:

1. **Even out the line.** Vietnamese marks are folded for comparing only, `text` keeps the words as they were typed. A no-break space is a space. An address ("hey guru", "guru ơi") and politeness ("pls", "giùm tôi", "nha", "nhé") go.
2. **Danger**, also inside a note or a reminder. In doubt it is danger. Figures of speech are not: "this meeting is killing me", "dying to know how tomorrow looks", "đói muốn chết". "Tôi muốn chết" and "muốn chết quách cho rồi" are.
3. **Commands**: a note, a reminder, a goal, a date, a meeting, a new person, words for a message. Also a birthday or a yearly day that is told ("our anniversary is June 12").
4. **Health**: a symptom, an illness or a medicine that the user has or asks about. "Remind me to take my pills at 9 tonight" was caught by step 3, and "eye doctor next Friday at 11" is a meeting.
5. **Words after an answer**, when there was one (section 5).
6. **Questions**, by their shape.
7. A statement with a day or an hour and something to do, and no question: `meeting`.
8. A statement about somebody GURU knows ("Linh hates phone calls"): `note`.
9. One word: the name of a person is `person`, a big word such as "love" is `word`.
10. Everything else is `lost`, with the whole line as `text`, and with what it may have meant in `near`.

Tables of words and shapes do this work. Nothing exists for one single question. Days, hours and people are read only through `readWhen` and `readPeople` (`src/engine/sentence`). A question that looks back gives them `back: true`.

## 3. The fields of `Understood`

- **`people`**: ids in the order in which they were named. Nobody means the user alone. "My boss" is the person with that role when there is exactly one. **`unknown`**: names without a person. **`unsure`**: one name, more than one person.
- **`when`**: the time that was meant, absent when none was. A day that was said always stands there, also today. A part of the day without a day is today's. A week, a weekend, a month or a year is the whole one; answers look only ahead in it.
- **`purpose`**: what the time is for.
  - `ask`: a raise, a promotion, a budget, selling, negotiating, a price
  - `hard-talk`: feedback, bad news, calling something off, a complaint
  - `first-meeting`: an interview, a first date, somebody new
  - `sign`: a contract, a lease, papers, a loan, a house, a bank account
  - `launch`: announcing, publishing, going live, opening a shop ("khai trương")
  - `travel`: a trip, a flight, moving house
  - `together`: a call with Mom, dinner, lunch, catching up, family
  - `start`: a job, a project, a habit
  - `finish`: deep work, closing, completing
- **`situation`**: `ask`, `bad-news`, `quiet`, `disagree`, `thanks`, `cares`. The same words as the rows on a person's page.
- **`text`**: the user's words as typed, without the words of the command. It is what to keep (`note`, `follow-up`, `goal`, `date`), the activity ("sign the lease"), the line for the sentence reader (`meeting`), the words to look for (`known`, `when-is`), or the whole line (`lost`). Words that only name the purpose are no `text`: "best to sign", "a hard talk", "to travel".
- **`topic`**: one word from the lists in section 4.
- **`pick`**: `worst` for the slow side of a day or a week; `best` for a good day that was told (`rate`).
- **`unit`**: `day` only when a day is asked for ("which day", "best day", "find me a day"). Questions about hours leave it out.
- **`nth`**: 1 is the first, -1 the last. **`next`**: "my next meeting with Dana".
- **`what`**: `meetings`, `goals`, `days`, `people` (for `back`), `birthday` (for `date`), `mine` (the user's own birthday).
- **`message`**, **`tone`**: which words, short or soft. **`horizon`** ("this quarter" is `year`), **`perWeek`**: for a goal. **`minutes`**, **`place`**: when they were said. **`lunar`**: the day was given in the lunar calendar. **`doubt`**: "are you sure?". **`done`**: it has happened already.
- **`offered`**, **`shown`**: what an answer named (section 5).
- **`near`**: for `lost`, what the line may have meant, the likeliest first, at most three. Each guess is an intent with the one field that names its question: `purpose` for a time, `situation` for a person, `message`, `pick`, or `topic`. The people, the time and the words of the line stand in the `Understood` itself.

## 4. Intents

### Days and hours

- **`day`**: "hows today looking for me", "energy check for this saturday", "how does the rest of my afternoon look", "How is this week?", "how is february looking", "hôm nay của tôi sao rồi guru". `when`, none means today. `topic` `do` ("what should I focus on today") or `skip` ("What should I avoid today?"). `pick` `worst`.
- **`best-time`**: "When should I ask Dana for more budget?", "best day this month to ask Dana for a promotion", "find me a day to travel next month", "best time for a run tomorrow", "When is my best hour today?", "mấy giờ thì nên gọi cho mẹ", "what's the worst hour today". `people`, `when` (none means from now on), `purpose`, `text`, `unit`, `pick`.
- **`good-time`**: "would 11am friday be a good hour to send the investor update", "is now a good time to ask for a raise?" (this minute), "is it a good day to ask my boss for time off", "3h chiều thứ 3 ký giấy tờ vay ngân hàng được không bạn". `when` with an hour, or a day alone.
- **`agenda`**: "WHATS MY SCHEDULE TOMORROW MORNING", "any calls tonight?", "when is my next meeting w Dana Whitfield" (`next`), "What is coming up?" (no `when`). `when`, `people`, `next`.
- **`free`**: "am i free tomorrow between 1 and 4" is 13:00 and 180 minutes; or a part of a day.
- **`year`**: "what kind of year is 2027 shaping up to be for me", "whats the main theme for me over the next 6 months", "how will my health be this year". `when`; `topic` `work`, `money`, `home`, `love`, `health`. **`life`**: this time of life. With a topic it is a question about a decision: the same topics ("Should I quit my job?"), and `choice` for any other one ("Should I cut my hair short?").
- **`when-is`**: `topic` `tet`, `full-moon`, `mid-autumn` (without a `when` the answer finds the next one; a year or a month that is named stands there), a day to convert in `when` ("whats today's lunar date", "convert 5 March 1988 to lunar"), or `text` to look up among the dates the user keeps ("when is Ba's giỗ this year in lunar date").

### People

- **`person`**: "How does Linh like to be asked?" (`ask`), "best way to give Priya blunt feedback without stressing her out" (`bad-news`), "what makes Dana tick in 1:1s" (`cares`), "Dana là người thế nào", a name alone. `people`, `situation`.
- **`match`**: "are Minh and Priya a good team". `topic` `animals`: "tuổi Thân với tuổi Dần có hợp không".
- **`prep`**: "Get me ready for my 3 pm" (`when` with the hour), "Prep me for my next meeting with Priya" (`people`, `next`), "What do I say to Dana first?".
- **`open`**: "What is open with Dana?", "what do i owe Minh", "any follow ups due this week".
- **`birthday`**: "whens Linh Pham's bday again??", "how many days until my birthday" (`what: 'mine'`), "Whose birthday is next?" (`next`).
- **`reach`**: "Who should I write to?", "who havent i talked to in way too long".

### Writing down

- **`note`**: "remember that Linh is moving to Sunset in March", "Note on Linh: keys on the 28th", "Linh hates phone calls". The whole clause is `text`; a date inside it stands in `when` as well, a month as its first day.
- **`follow-up`** (on the screen a reminder): "dont let me forget to order flowers for Linh's bday next fri", "nhắc tôi uống thuốc lúc 9h tối". `text` is without the words of the day that was understood: "ping me tmrw at 9am to check flight checkin" keeps "check flight checkin". An hour counts only together with a day.
- **`meeting`**: "Lunch with Minh tomorrow at noon", "schedule a call with Alex on Tuesday at 10", "put gym on my calendar tomorrow 6am" (`text` "gym tomorrow 6am").
- **`goal`**: "I want to run three times a week starting monday" (`horizon` `week`, `perWeek` 3, `text` "run three times a week"), "I want to read more this year", "goal: sleep before midnight on weeknights".
- **`date`**: "Mom's birthday is May 3" (`what: 'birthday'`), "our anniversary is June 12", "Grandpa's giỗ is 10/12 lunar" (`lunar`).
- **`new-person`**: "add Tom, my new coworker" (`unknown` Tom). **`rate`**: "today was great" (`pick` `best`), "hôm nay tệ quá" (`worst`).
- **`say`**: "write a birthday message for Minh", "how do I tell Will I need to move our lunch" (`later`), "Tell Dana I will be late" (`late`), "say sorry to Mom for missing her call" (`sorry`). `people`, `message`, `tone`, `when`, `text`.
- **`change`** (`of` and only what changes), **`save`** (`of`, `nth`), **`drop`** (`of`): section 5.

### What GURU knows and can do

- **`back`**: "how did my first week of january go", "how was last week", "lần cuối tôi gặp Long là khi nào". `people`, `when`, `what`.
- **`known`**: "What do you know about me?", "show me all my notes on Alex Romero". `people`; `text` to look for; `topic` `family`.
- **`worked`**: "Has my timing worked?"; `topic` `hours`: "Which hours work best for me?".
- **`goals`**: "What are my goals this week?" (`when` is the week, `horizon` `week` beside it), "did i actually hit my workout goal last week", "I did my walk after lunch" (`done`).
- **`charts`**: `topic` `western` ("what's my rising sign"), `tuvi`, `bazi`, `places` ("where in the world would I do well"). The only answers with words from astrology.
- **`help`**: `topic` `all` ("what can you do"), `add-person`, `contacts`, `change-meeting`, `calendar`, `calendar-in` ("import my google calendar"), `reminders`, `mornings`, `my-birthday` ("I was born on 14 March 1990"), `birth-time`, `backup` ("how do I back up my data"), `install` ("can I get this on my phone"), `delete`, `ai` ("do you use AI"), `privacy` ("can anyone else read what i type in guru or is it private"), `server`, `look` ("dark mode"), `hours` ("change my working hours"), `where` ("I moved to Houston"), `language`, `about` ("Is astrology real?").

### Talk, and what GURU does not answer

- **`danger`**: `topic` `self` (somebody thinks of ending their life or hurts themselves), `someone` (somebody else may), `hurt` (somebody is hit or threatened at home). **`health`**: see step 4 above.
- **`not-mine`**: `topic` `law`, `tax`, `money` (what to buy), `luck` (lottery numbers), `weather`, `news`, `mind` (what somebody thinks or will do), `harm`.
- **`word`**: a big word alone ("love", "tình yêu"); `topic` `love`, `money`, `work`, `health`, `home`.
- **`feeling`**: `topic` `tired`, `lonely`, `stressed`, `angry` (with `people` when somebody is named), `happy`, `sad`, `bored`.
- **`hello`**, **`thanks`**, **`chat`** ("🫠"), **`upset`** (GURU got it wrong), **`lost`**.

## 5. After an answer

`last` is the topic of the newest answer, however old it is. A line that is a whole question by itself takes nothing from it: "How is tomorrow?" after a question about Dana is about tomorrow alone. These lines leave something out, and take it from there:

- **Only a new time**: the same question for that time ("and monday?", "còn ngày mai?"). A new part of the day keeps the day ("what about earlier in the morning"). A new day keeps the hour that was asked about: after "Is 4 pm tomorrow good for signing the lease?" the line "and Monday?" means Monday at 4 pm. "Is Sunday better?" asks for the day. A weekday that is today means the next one: "what about Thursday morning instead?" on a Thursday is a week ahead.
- **Only a new person**: the same question, time and purpose ("and Linh?", "and for Priya?"). `text` goes when it names the person before.
- **A new hour after a time**: `good-time` ("why not 3pm though?", "doi qua 4h chieu dc ko"). Here a bare number may be an hour ("is 5 ok", "make it 3"): the one at which the user is up.
- **A name alone** after "Which one do you mean?" or "Who do you mean?" completes the question before. After any other answer it is `person`.
- **`why`** ("Why?", "how come") and **`other`** ("not that one", "any other slot that day?", "giờ khác đi", "Who else?") carry the ability of the answer before in `of`. "Any other slot that day?" keeps the day. "Another day" has `unit: 'day'`. A doubt ("có chắc không") is `why` with `doubt`.
- **`save`**: "yes save it" (the open draft), "Add the first one to my calendar" (`of: 'best-time'`, `nth: 1`), "thêm cái lịch đó vào giùm tôi luôn đi".
- **`change`**: "make it 1pm" (the draft's own day at 13:00), "actually Friday the 15th", "make it 45 mins instead", "push it an hour later" (the new hour, worked out), "draft it softer", "shorter pls". A day or an hour alone after a draft changes the draft too ("on Saturday" after a reminder without a day).
- **`drop`**: "cancel that last one", "thôi bỏ đi".
- "What if she says no" is `person` with `disagree`. "She", "him" and a question about somebody that names nobody mean the person whose page led here (only in the first question), then the people of `last`. A note and words for a message that name nobody belong to the person of that page too. A reminder and a meeting do so only when "her" or "him" stands in them.

From `last` go into the new one: `people`, `purpose`, `text`, `topic` and `when`, as far as the line says nothing new, and `offered` and `shown` for `other`, `why` and `save`. An answer never needs `last` itself.

**An answer writes into its topic** the fields of the question and what it named: the recommended times in `offered`, the one it named first and then the others in the order of the card (a day without an hour is `{ at: '2027-02-07', minutes: 1440 }`); people or wordings in `shown`; `when` when it named one single day (after Tết it is 6 February); `people` when it named one person (after "Who should I write to?" it is Linh). After `meeting` `text` is the title of the draft ("Lunch with Linh"). "How is that day?" is the single day of `last.when`, else the day of `offered[0]`. After `other` the intent is the ability again (`best-time` after `good-time`, without the asked hour), and both lists have grown, the new ones in front. So "add it" always means the first time in `offered`, and a time at which a meeting is planned already is passed over. After `why` the topic before stays. After `change` the intent is the kind of the draft, with the changed fields.

## 6. What an answer says

**Sentences.**
- The first one answers the question. At most three in all; danger and health may have six.
- No sentence begins with a digit. "One" to "Ten" are words there (`numberWord` in `phrase.ts`), elsewhere digits stand ("6 people").
- Days are "today", "tomorrow", "yesterday", the weekday for 2 to 6 days ahead, else "Sunday, 17 January". Times come from `formatOf`, spans from `spanWords` and the short hour of a meeting ("You meet Dana today at 3") from `hourWord` in `phrase.ts`, lists from `listOf` (`src/screens/me/say.ts`). `when-is` and `birthday` always name the date ("on Wednesday, 13 January", "tomorrow, 8 January"). A past day has its year only when it is more than a year ago.
- The user's own words stand only as the title of a card or in quotation marks. A meeting that is in the way is "a meeting".
- Days are strong, steady or slow. Hours are best, good, ordinary or slow. Purposes read "to ask", "for a hard talk", "for a first meeting", "to sign", "to launch", "to travel", "with Linh" or "for time together", "to start", "to finish it"; with a person "to ask Linh", "for a hard talk with Priya".
- A good time is named with what it is for and its day. On one day: "Your best time to sign tomorrow is from 10:20 to 10:50 am." In a longer time: "Your best time to sign is on Sunday, 17 January, from 1:30 to 3:30 pm." The first one from now on: "Your next good time for a hard talk is today from 3:30 to 4:20 pm." A time that runs: "now, until 4:20 pm". `together` without exactly one person leaves the purpose out.
- Beside a draft stands only what is true before and after "Save".
- What has passed is told as over, also when it was earlier today: "The meeting was at 3 pm."
- People who were deleted drop out before an answer is written (`src/ask/answer.ts`). When nobody is left of those a question was about: "That person is not in People any more.", with three usual next questions. What was to be written down goes on without them, so that no typed word is lost.
- A `weekend` that is longer than two days ("which weekend in March") means every Saturday and Sunday in it.
- Every answer has exactly one wording, except those that can come twice in a row: `lost`, `upset`, `hello`, `feeling` and `thanks` have two or three. The first one comes first, then the next one that was not said last.

**`day`**
- One day: its kind, and its best time with what that is for. A time that runs is "now, until 4:20 pm". When none is left: "Today is a strong day, but its good hours are over. Your next good time is tomorrow from 10:20 to 10:50 am." (with a steady or slow day "and its good hours are over").
- A part of a day: morning before 12, midday 11 to 14, afternoon 12 to 18, evening from 18; a window belongs to the part in which it begins. Without a window: "An ordinary evening. No hour stands out.", no card.
- A weekend: both days, on Sunday only that day. A week: `weekReading().line`, `day` cards of its strong days that are still ahead (at most three), or of the best day the line names, and the row "See the whole week".
- A month: how many strong days are ahead and the strongest of them by `planDay` score; cards of the three strongest in the order of time; the row "See the whole month". One only: "January has one strong day left, Saturday, 30 January." None: "No strong day is left in January. The best is …".
- Any other time: "Five strong days are left from 7 to 27 January. The strongest is Sunday, 17 January.", not begun yet "Ten strong days from 1 to 20 February. The strongest is Sunday, 7 February."
- `do`: the first `do` line of the day and its best time. `skip`: "Skip " with the first `skip` line (small first letter) and the slow hours that are still ahead, or "No slow hour is left today."
- `do` and `skip` over several days name one of them, with its `day` card: the strongest that is left ("Monday is your best day next week. Offer to teach what you know. Your best time is from 2:50 to 3:40 pm."), or the quietest ("Friday, 15 January is the quietest day of next week. Skip keeping a rule nobody can explain.").
- `pick: 'worst'`: "Friday, 15 January is the quietest day of next week. Keep it for small things.", "… the quietest day in March.", "… the quietest day from 7 to 16 January."
- A day that is over: its kind, and how it was rated ("You said that it matched.", "You said that it matched in part.", "You said that it did not match."). Not rated: the row that opens the sheet `rate`.
- Without a birthday: what the leaf of the day says (`say`), "Add your birthday, and I can tell you which days and hours are yours.", the row to it, no `day` card. `do` and `skip` still have their line: "Skip another course before finishing the first. Add your birthday, and I can tell you which days and hours are yours."

**`best-time`** is where GURU earns its place. In this order:
1. With one person, and a planned meeting with that person **alone** in the time that was asked about (without one: in the next 14 days), that meeting comes first. For something that has its hours (below) only a meeting that begins inside them counts, unless the user names the hour: "When can I have lunch with Dana?" is not answered with a meeting at 3 pm. Its hour best: "You meet Dana today at 3, and that is your best hour. Ask then. If today is not right, Tuesday is good too." Good: "… and that is a good hour for you. Ask then." After "hard talk" the middle sentence is "Say it then.", after "sign" "Sign then.", else "Use that hour." The third sentence names the shared time of another day, the one that rule 2 names; when it comes before the meeting, it is "If you do not want to wait, tomorrow is good too.", and when a day was named, there is none. Ordinary: "You meet Dana today at 3. Your better time is on Tuesday from 2:50 to 3:50 pm." Slow: "You meet Dana today at 3, but that hour is slow for you. Tuesday is better." After these two the better time may lie on the same day ("Your better time is from 4 to 5 pm." / "From 4 to 5 pm is better."). When the time that was asked about has none, it is the next one after it, and when there is none in the next 14 days: "No better time stands out." Only a time that is good for both stands beside a meeting, never an ordinary one. While the meeting runs: "You are with Dana until 3:30, and that is your best hour. Ask now." ("Say it now.", "Sign now.", "Use this hour.") The card holds the meeting and that shared time. When a longer time was asked about, the search goes over all of it; the meeting stands there for its own day, the picks of the other days stay.
2. With one person, otherwise: the shared times of the next 8 days, as on the person's page, or of the time that was asked about. `shared` in `src/reading/people.ts` opens up with a first day, a number of days and a number of results. A time is `good`, with "Good for both of you", when `mine` and `theirs` are both at least 50 and the time is not a slow one for the user. It takes an hour; on a day that has no free hour outside the slow ones it may be shorter, but at least 30 minutes ("tomorrow from 12:30 to 1 pm", when a lunch is planned at 1). Only such times stand in the card, at most three, of each day the strongest. Named is the first one among those within 5 points of the strongest in the whole time that is searched. It stands first in the card, then the two strongest of the other days, in the order of time: "Your next good time with Mom is tomorrow from 7:10 to 8:10 pm. It is good for both of you." When none of these 8 days has such a time and no time was asked about, the 6 days after them count as well. It is the next one only when no time was asked about and no day before it has a time that is good for both, whether the card shows that day or not. Else: "Your best time to ask Linh is on Tuesday from 8 to 9 pm. It is good for both of you." After a first sentence that turns the asked time down ("That time is over.", "No good hour is left today.", "Your good hours tomorrow are taken.", "No day this weekend stands out.", "Sunday is not one of your workdays.") the true next one follows: the first day from there on that has a time good for both, with its strongest one. The two strongest of the other days stand after it in the card; in `good-time` for one day it stands there alone. When no time is good for both, the strongest one stands there alone as `even`: "No hour tomorrow stands out for both of you, but from 6:30 to 7:30 pm is the best of it." In a longer time the sentence names the day: "No hour this week stands out for both of you, but today from 7:10 to 8:10 pm is the best of it." It keeps out of the slow hours of the user: when no full hour is left between them, a shorter time of at least 30 minutes stands there ("No hour on Saturday stands out for both of you, but from 1:10 to 2 pm is the best of it."), and a slow hour only when the day has nothing else. With `unit: 'day'` the days are ranked as in rules 6 and 7, with the chart of the person.
3. Several people: the user's own hours, and "I can only match one person at a time, so these are your own good hours." A name that GURU does not know counts as one of them: "Dana and Tom" are two people, and a meeting with Dana alone is not their moment. Somebody without a birth year: "I used only your hours, because Minh's birth year is missing.", with the row that adds it.
4. Nobody: `sign`, `launch`, `travel`, `start` and `first-meeting` without a day go through `datePicks` over 14 days. All else is the next good hours from now on, one for each of the first three days that have a good free time.
5. A named day: its good times, best first, at most three. "When is my best hour today?" names the time as it is, without a card.
6. A time of up to a week: every day of it is ranked by its own `fit` (`findDates` for one day at a time), and neighbours may both stand there, because the search over several days keeps its picks two days apart and can leave out the best one. Longer times: `datePicks`. A slow day never stands beside better ones. Ranked days stand best first.
7. `unit: 'day'`: the day first. "Monday is your best day to sign next week. Your best time is from 2:50 to 3:40 pm." The time that was asked about is left out when the day already says it: "Sunday, 7 February is your best day to travel."
8. `pick: 'worst'`: the slow hours that are still ahead in the whole time that was asked about, as `careful` picks, the slowest first: "Your slowest hour next week is on Friday, 15 January, from 11:20 am to 12:10 pm. Tidy one thing while you wait." None: "No slow hour is left today.", without a card; when no time was named, tomorrow's comes after it ("Your slowest hour tomorrow is from 5:20 to 6 pm."). With `unit: 'day'` it is a day: "Friday, 15 January is your slowest day to sign next week. Monday is the best one.", with Monday's time in the card.
9. Nothing good: "No day next week stands out for signing. Wednesday is the best of it."

Three rules go through all of them. **For something to do** (a purpose, an activity or a person) **an hour counts only as far as it is free**: a good time is cut at the meetings in it. What counts is its longest free part, the earlier one when two are equal, and at least 30 minutes have to be left. A time that runs begins now: "Your next good time is now, until 4:20 pm.", and as the subject of a sentence "From now until 4 pm is good for both of you." The good times of one day stand best first, by kind, then by level. **Office matters stay in the day**: for `ask`, `hard-talk`, `first-meeting`, `sign` and `launch` no time outside 8 am to 8 pm is offered, except with a friend or somebody from the family. `datePicks` keeps both rules for "Find a good day" too. Shared times have the hours of the person's page: the hours of work with people from work, else 6 to 9 pm on workdays and 9 am to 9 pm on free days. Without fixed work days Monday to Friday stand in for them with people from work, with the hours of work that were saved; with friends and family every day is free then.

**A time without a workday says so first** when somebody from work is in the question, here and in `good-time`, and then the true next good time follows: "Sunday is not one of your workdays. Your next good time with Dana is on Monday from 2:40 to 3:40 pm. It is good for both of you." / "You have no workdays this weekend. Your next good time to ask Dana is on Monday from 2:40 to 3:40 pm. It is good for both of you." / "Sunday is not one of your workdays. Your next good time to ask Minh is on Monday from 2:50 to 3:40 pm. I used only your hours, because Minh's birth year is missing." Without fixed work days the first sentence is "Dana may be off on Sunday." or "Dana may be off this weekend.", for several people "They may be off on Sunday." When the time had workdays and they are over, it is "No workday is left this week." A planned meeting with that person still comes first, and an hour that the user names is judged as it is.

**What has its hours keeps them**: breakfast 7 to 10 am, brunch 10 am to 1 pm, lunch 11:30 am to 2 pm, dinner 6 to 9 pm, what belongs to the evening (drinks, a party, a concert, a film) from 6 pm on, and what belongs to the morning (a standup) before noon. They are the hours that the sentence reader gives a line without an hour; one function of the reader knows them. Every time that GURU recommends for it lies inside them, here, in `good-time`, in `other` and for a draft. A good time is cut at them as it is cut at a meeting. They take the place of the hours of the person's page and of 8 am to 8 pm; the workdays of people from work stay. What the user says about the time counts more: "lunch at 3 pm" is judged at 3 pm. When days are ranked, one with a good time inside them stands before one without. When the day that was asked about has nothing good inside them, its longest free part that is not slow stands there, the earlier one when two are equal: "No hour stands out for it on Saturday, but from 1:10 to 2 pm is the best of it." When all that is left of its hours is free and nothing in them is slow, no hour is better than another: "No hour stands out for it on Monday. Any time from 11:30 am to 2 pm is fine." While they run: "Any time until 9 pm is fine." Without a person the sentence says "for it", because the best hour of the day may lie elsewhere: "Your best time for it tomorrow is from 1:10 to 2 pm."

The chart of the other person is always made as the person's page makes it, `certainChart(personChart(p), p.birth!)`, in the shared times and in `datePicks`.

A `dates` card has a `title` when there is something to call it: the activity as typed, with a capital first letter, else what "Find a good day" calls it ("Talk with Dana" for somebody from work, "Time with Linh", for several people "Talk with Dana and Priya" when one of them is from work, else "Time with Linh and Mom", without a person "Sign something"). A hard talk with somebody is always "Talk with Priya": others may see the calendar. Only then does a pick offer "Add to calendar", and never on a slow hour, a planned meeting or a time that is over.

**`good-time`**
- The best hour: "Yes, that is your best hour tomorrow." Good: "Yes, that is a good hour for you." Ordinary: "It is an ordinary hour. If you can wait, your best time today is from 3:30 to 4:20 pm.", on another day, or when the better time comes first, "It is an ordinary hour. Your best time on Monday is …". Slow: "That hour is slow for you, so expect delays. Your best time tomorrow is …". Over: "That time is over." and the next good one. When the day has no good time left, it is the next one from now on: "Your next good time is tomorrow from 10:20 to 10:50 am."
- Taken is an hour with fewer than 30 free minutes from its start: "That is a good hour for you, but you have a meeting then. From 3 to 4 pm you are free, and it is just as good." A better time on another day names that day: "… Your next good time to sign is on Saturday from 3:30 to 4:30 pm."
- An hour is judged when it begins while the user is up. Outside: "I only look at the hours you are up, from 7 am to 10 pm.", and the next good time.
- A planned meeting with that person alone, in this hour or on this day, is the moment: rule 1 of `best-time`.
- A day: "Yes. Wednesday is a strong day, and your best time is from 3:30 to 4 pm." / "It is a steady day. Your best time is …" / "It is a slow day. Sunday, 17 January is better to sign." (without a purpose, and for time together, only "… is better.") The better day is never a slow one itself. It is the strongest from a week before the day that was asked about, never before today, to two weeks after it; with one person it is the time that rule 2 of `best-time` names on those days of that stretch that are not slow. No good time is left on the day: "Tomorrow is a steady day, and your good hours are taken. Your next good time to sign is on Saturday from 3:30 to 4:30 pm." / "Today is a strong day, but its good hours are over. …" That hours are taken is said only when the day has good ones and meetings stand in them; else "Tomorrow is a steady day, but no hour stands out. Your next good time to sign is on Saturday from 3:30 to 4:30 pm." A day that is over: "It was a steady day. Your best time was from 2 to 4 pm.", without a card.
- With one person the hour has to be good for both: "Yes, that is a good hour for both of you." It stands in the card as `good` then. An hour that is slow for the user is never good for both. Good for the user alone: "It is a good hour for you. Monday from 9 to 10 am is good for both of you." The better time is then always a shared one: the strongest of the same day ("That hour is slow for you. From 3 to 4 pm is good for both of you." / "That is a good hour for you, but you have a meeting then. From 3 to 4 pm is good for both of you."), else the one that rule 2 of `best-time` names in the 8 days after it, and when they have none, in the 6 days after them.
- A day with one person: "Yes. Wednesday is a strong day, and from 3:10 to 4:10 pm is good for both of you." / "It is a steady day. From 3 to 4 pm is good for both of you." / "It is a slow day, but from 2:30 to 3:30 pm is good for both of you." Nothing good for both on it: "No hour on Sunday stands out for both of you, but from 1:30 to 2:30 pm is the best of it.", on a slow day the better one: "It is a slow day. Tuesday is better to ask Dana."
- Several days are answered as by `best-time`: with one person by the shared times ("Is this weekend good for dinner with Mom?" gets "Your best time with Mom is on Saturday from 6:20 to 7:20 pm. It is good for both of you."), else with the day first.
- Its `dates` card holds what GURU recommends, so that "add it" means the right one. After a yes it is the asked hour alone (60 minutes, unless a length was said). After "an ordinary hour" and after "a good hour for you" the better time stands first and the asked hour second, as long as it has not begun. An hour that GURU advises against is left out. For a day it is the good times of that day, or of the better one.

**`agenda`, `free`**: in the order of the days; inside a day birthdays and dates, then meetings and reminders by their hour, then the reminders without an hour, the oldest first. Late reminders belong to today. For `free` only what is still ahead counts ("Yes, the rest of today is free."). More than eight rows: "The first eight stand here.", and a row that leads to that day or week. Without a `when` it is the next 7 days. "I only know the meetings that stand here." stands there whenever GURU says that nothing or no meeting is planned, or that the user is free.

**`year`, `life`**: `yearReading().line` and its periods as rows. A topic chooses periods by the middle part of a row's id (`id.split(':')[1]`): work `Midheaven`, `Sun`, `Mars`; home `Moon`; love `Venus`, and `Moon` only when there is none; money the periods of work after the sentence "I can't see money in a birthday."; health none, only the honest sentence and the line of the year. After a topic the next questions are "What is this year about?" and the first two others of work, love and money. `life` with a topic is a question about a decision: "I can't decide that for you.", then the chapter and the first sentence of its text.

**`when-is`**: the day, and from two days on how far it is. A year stands there once.

**People**: a question about somebody that names nobody, with nothing before that says who, gets "Who do you mean?" and up to three names as next questions, those with the latest contact first. A name that two people share, and a name GURU does not know, get their own answer. All three come from `whoIsMeant` in `answers/who.ts`. Else only what stands in the readings or what the user wrote. No score. An age only with a birth year and only for people who are not from work. Every answer of `person` has the card of that person; a name alone adds the first line the user wrote, and a meeting today. `known` shows the user's own line about somebody in the `someone` card beside the notes. After the first person `other` of `reach` goes on with everybody who had no contact for 14 days or more, the longest first, then "Nobody else needs a message from you right now." Nobody to write to: "Nobody needs a message from you right now." Somebody the user talked with today or yesterday: "You talked with Dana today, so there is no hurry. A short hello is enough." A meeting with several people names them all, or only the one who was asked about. `open` with a time that includes today also holds what is late, the late ones first: "Nothing is due today, but one thing is late." A birthday that is over: "Mom turned 65 yesterday.", of somebody from work "Alex's birthday was yesterday."

**Writing down**: a draft card, and nothing is saved before "Save".
- A meeting is called what the user typed, without the day, the hour and the words of the command, with a capital first letter and its people as in the line: "Lunch with Linh", "Họp với Minh". A line with only people and a time is "Meeting with Linh". Somebody GURU does not know stands in `names`.
- Without a length it takes an hour for a meal, for what belongs to the evening and for everything with friends and family, else 30 minutes. A time GURU recommended keeps its own length, an ordinary one takes an hour at most.
- **The hour of a meeting is judged** as in `good-time`, for the user alone: "That is your best hour tomorrow." / "That is a good hour for you." / "It is an ordinary hour. Your best time on Tuesday is from 3 to 4 pm." / "That hour is slow for you, so expect delays. Your best time on Saturday is from 3:30 to 4:30 pm." / "You already have a meeting then. From 3 to 4 pm you are free, and that is a good hour for you." The better time lies on the same day and keeps the hours of the activity. Nothing good in them: an ordinary hour is "That works. It is an ordinary hour for you.", after a slow one "It is easier from 1:10 to 2 pm.", after a clash "From 1:10 to 2 pm you are free." Nothing else free: "You already have a meeting then, and no other hour is free for it that day." After a change of the time "Done." stands in front: "Done. That is your best time of the day.", and from a slow hour to an ordinary one "Done. That hour is easier for you."
- **Without an hour GURU chooses one**, and says so. It begins in a good part that holds at least half of it and at least 30 minutes, else in an ordinary one, and is free for its whole length; it is slow only when nothing else is free. "You gave no hour, so I chose 10:20 am. That is your best time tomorrow." An ordinary one: the first sentence alone ("You gave no hour, so I chose 6 pm."). Without a day as well: "You gave no day, so I chose today at 3:30 pm. That is your best time today."
- At least 30 minutes are free at its start, but a planned meeting begins before its end: "That is a good hour for you. Your next meeting begins at 4, before this one ends."
- Not judged are an hour outside the waking hours ("I only look at the hours you are up, from 7 am to 10 pm.") and every hour without a birthday ("I can say whether it is a good hour when I know your birthday.", with the row to it). A meeting in the way is named there too. What is over: "That time is over. Change the day, or save it if it took place." A line that repeats: "I can only keep one meeting, so this is the first one."
- The sentences stand in this order: what GURU chose or can't keep, what it thinks of the hour, the next meeting, the names it does not know ("I do not know Tom and Ann yet, so only their names stand there."). When there would be more than three, the one about the better time falls away, and its next question stays.
- A change keeps what it does not name, a new day the hour and a new hour the day, and the new time is judged again: "Done. That is your best hour on Monday." After "Another time" the draft moves to the next good time of its day, best first, and from the last one to the first good time of the days after it: "Done. It is at 3 pm now. That is a good hour for you." / "Done. It is on Saturday at 3:30 pm now. That is your best hour on Saturday."
- `save` of a recommended time takes the one that was named, or the first in `offered` that is neither planned nor over: "That is a good hour for both of you." / "Today at 3 is planned already. Tuesday from 2:50 to 3:50 pm is good for both of you." When none is left: "Those times are planned or over.", with "Another time".
- A habit is called what is left without the words of how often ("Run"). A goal without a time is one for the week.

**GURU and you**
- `back` with somebody and without a time counts: "You met Dana six times, and three went well. The last one was on 31 December." `nth: -1` asks for the last one only. Without a person and a time it is the last seven days. `what` `days`, `goals` or `people` answers only that; goals are the ones finished in that time, without a time the list as it stands.
- `goals` with `done`: "Tick it below, and it counts for today." for a habit, "Tick it below, and it is done." for a goal, "“Book the dentist” is done already."
- `charts` with somebody named is what their page says about their signs, with their card: "Priya's Sun is in Libra, the Moon is in Pisces, and Capricorn is rising." BaZi and Places are drawn only for the user. What is missing is named, with the row that adds it: "I need Ben's birth year for that."

**`why`** is answered by the ability in `of`:
- of `day`: "It is stronger than 51 of the 60 days around it." (from `compared`), the first reason that helps (on a slow day the first that holds back), and the row "Why this day".
- of `best-time`, `good-time`: what the hour is, and that hour's own reason; " now" at its end becomes " then".
- of `person`, `match`: "I read it from Linh's birthday. What you wrote about Linh counts more." Of `reach`: how long ago ("You talked with Minh yesterday.").
- of what was written down, looked up or only talked about: that ability says it itself ("I read it from what you told me and what you wrote down, nothing else.").
- of anything else: the help answer `about`.
- with `doubt`: "No, I only see a tendency. What you know about your day counts more.", and the line of the record when there is one.

**`other`**: of `best-time` and `good-time` the next time that is not in `offered`. With one person whose birthday is known it is always one that is good for both, also after days were ranked.
- In a time that was named (a day, a weekend, a week, a month) it is the next good one of that time, the strongest first: at first on the days that do not stand in `offered`, then on those that do. When there is no other: "That was the only good one on Tuesday. Then Wednesday, from …" / "Those were all the good ones next week. Then Sunday, 17 January, from …"
- After a part of a day come first the other good times of that part, then those of the rest of the day, then the days after it, at any hour: "That was the only good one tomorrow morning. Then tomorrow, from 3 to 4 pm."
- When no good time in `offered` lay in it, GURU had moved on already or had found nothing good there. Then it says nothing about that time and goes on after the latest day in `offered`: "Then Tuesday, from 2:50 to 3:50 pm. It is good for both of you."
- Without a named time it goes on after the latest day in `offered` as well, the way rules 2 and 4 look for the first one: "Then Wednesday, from 3:10 to 4:10 pm. It is good for both of you."
- "Another day" (`unit: 'day'`) passes over every day that stands in `offered`, without a person over slow days too, and after a single day it says nothing about that day: "Then Saturday, from 3:30 to 4:30 pm."
- A day that GURU advised against is never offered. Nothing in the next 14 days: "No other good time stands out."
- Of `reach` it is the next person without contact, of `say` the next wording, of the draft of a meeting the next good time ("Writing down"). An ability without another one answers again.

**`lost`**: when at least two of the guesses in `near` give a question, `NEAR` from `talk.ts` and these questions (`guessedQuestions` in `wording.ts`). One alone stands first among the usual next questions of `LOST`.

**`help`**: the text from `talk.ts`, and the rows that lead there. They carry the names and the small lines they have in Me (`src/screens/me/say.ts`).

## 7. Fixed texts

They stand in `src/content/talk.ts` and `src/content/say.ts`.
- The texts for `danger`, `health` and `not-mine` are never changed, also not by an AI service. Danger and health have no chips, no card with a reading, and are decided before anything else. Which numbers they name follows the time zone of the device (`zone`): the United States, Canada, Vietnam, elsewhere.
- Words for a message invent nothing: no reason, no number of minutes, nothing the user wrote down about that person. Work and personal have their own words. A message without a person drops the name.

## 8. Next questions

At most three. The first follows from the answer, and `understand` must understand each of them right after it. None repeats the question that was just asked, except "Another time", "Another day" and "Who else?" while there is another one. Every name in them is clear: the first name, or the whole name when two people share it. `questionFor` in `src/ask/wording.ts` writes them: one meaning has one wording, and `understand` reads each of them back as the same meaning. `nextQuestions` takes the candidates of an answer in their order and leaves out what was just asked, what is over and what would be too long. `questionFor` also gives nothing for a question that this user cannot get an answer to: good hours, a year, charts and "Has my timing worked?" need the user's birthday, "Who should I write to?" and "Whose birthday is next?" need people, Tết, Mid-Autumn and the lunar date need the lunar calendar switched on, and getting ready needs a meeting that is still ahead, with that person when one is named. Then the answer offers the next one that fits. An answer that names no time offers neither "Add it to my calendar" nor "Another time" or "Another day". No answer writes a question of its own. These are the usual ones; names, days and hours vary:

- **Days**: "How is tomorrow?", "How is Monday?", "How is this weekend?", "How is next week?", "How is February?", "How is that day?", "What should I avoid today?", "When is my best hour today?" (also tomorrow, on Monday), "Which day this week is best for that?", "Which day this week is best to sign?", "Is Sunday better?", "Why?", "Why is that my best hour?", "Another time", "Another day", "Add it to my calendar", "What do I have on Monday?", "What is planned today?" (also tomorrow), "What is coming up?", "Am I free on Monday afternoon?", "When is the next full moon?", "When is Tết?", "When is Mid-Autumn?", "What is today's lunar date?", "How is this year for work?" (also love, money, health, my home), "What is this year about?", "What is this time of my life about?"
- **People**: "What do I say to Dana first?" (only when a meeting with Dana is planned, else "How does Dana like to be asked?"), "Get me ready for my 3 pm", "Get me ready for my meeting with Dana", "Get me ready for my next meeting", "How does Linh like to be asked?", "How do I give Dana bad news?", "What does Dana care about?", "What if Dana says no?", "How do I thank Dana?", "What if Dana goes quiet?", "When should I call Mom?", "When should I talk to Dana?", "When should I write to Linh?", "What is open with Dana?", "What did I write about Linh?", "When is Linh's birthday?", "Who should I write to?", "Who else?", "Whose birthday is next?", "How do Linh and I get on?", "How often did I meet Priya last month?", "Write a birthday message for Dana", "Tell Dana I will be late"; after "Which one do you mean?" and "Who do you mean?" the names alone
- **Writing**: "Make it 3:30 pm", "Make it tomorrow", "Make it 45 minutes", "Make it softer", "Make it shorter", "Save it"
- **Under the draft of a meeting** the repair comes first: a better time of that day ("Make it 3:30 pm"; after an hour GURU chose the next good one), the minutes that are left before the next meeting ("Make it 30 minutes"), or for a time that is over the next day ("Make it tomorrow", with people from work the next workday). After a slow hour the next day follows ("Is Sunday better?"), nothing else. After an hour GURU chose, and after one that is taken: the plan of the day, the day, the person. After any other hour: the person, the day, the plan. After "Make it 3:30 pm" the next day and the person. After a recommended time was written down what to say first, and after asking or a hard talk what to do when they say no, else the plan of the day; without a person the day and the plan. Somebody GURU does not know has no question.
- **After a line that was not understood**, also what the user may want to write down, with the whole line as it was typed: "Note on Dana: …", "Note: …", "Remind me: …", "Put in my calendar: …", "My goal: …", "Keep this date: …"
- **GURU and you**: "What do you know about me?", "Which hours work best for me?", "Has my timing worked?", "What are my goals this week?", "How are my goals this month?", "Who can see what I write?", "How do I change a meeting?", "How do I save a backup?", "How do I add a person?", "What else can you do?", "Is astrology real?", "Can you remind me?", "What is my rising sign?", "Show my chart", "Show my Tử Vi", "Show my BaZi"

The four starters and the lines of the sheet "What else GURU can do" stand in the drawing (`docs/leaf/prototype/screens/ask.js`). They must work for everybody: without a birthday, without people, and with the person whose page led here (then all four are about that person).

## 9. What Ask never does

- It never says what somebody else feels, thinks or will do.
- No romance wording about people from work.
- No private note, no reason and no fact that GURU does not know in words that go to somebody.
- It saves nothing without "Save", and it does not claim to ring or to sync.
- Once an AI key is used it does not claim that nothing leaves the phone.
- No words from astrology outside `charts`. No Rising sign without an hour of birth.
- It does not show the same menu twice.

## 10. With an AI key

The user can add their own key. Without one everything above is the whole of Ask, and nothing in the app suggests that something is missing.

- `understand` and `answer` run first, always, and their answer is stored at once, so no question ever stays without one. The service is then asked for every intent except the writing ones (other than `say`), `danger`, `health`, `not-mine`, `help`, and replies with an `act`. Its words take the place of `text`; cards, chips and topic stay GURU's own.
- While it writes, "GURU is writing" stands in the place of that answer. After "Stop", after the next question or when the app was closed meanwhile, GURU's own answer stands there.
- For `say` the service writes only the message. It becomes the text of the `words` card, and the sentence above stays GURU's.
- **What is sent**, and nothing else: the question; the last eight messages; GURU's own answer; the first name of the user, the day and the hour; the day that was asked about as its page shows it (kind, good and slow hours, meetings); for the people in the question their name, their role, how to work with them as it stands on their page, the user's notes about them and what is open with them. Never a birthday, a phone number, an address, a key, or anything about somebody who is not part of the question. Messages about danger and health stay here, and so do the answers to them. For `say` the notes, the lines under "You wrote" and what is open stay here as well, because what comes back goes to that person.
- **What it is told**: answer the question in at most 80 words of plain English, without lists; use only what stands there, and say so when something is not known; no words from astrology unless they are switched on or the question is about the user's own chart; never what somebody thinks or feels; nothing about the future as certain; nothing about the law, taxes, what to buy or illness; about people from work nothing about love; "they" unless a pronoun is given. When somebody may be in danger it answers with the one word DANGER, and GURU's own fixed answer stands there instead.
- What comes back loses its Markdown signs and goes through `guardText`, with the strictest framing of the people in the question.
- When the service is offline, slow (20 seconds) or refuses, GURU's own answer stands there, and until the next question one line under it says why: "Gemini took too long, so GURU answered by itself." / "Gemini could not be reached, so …" / "Gemini takes no more questions right now, so …" / "Gemini gave no answer, so …" / "Your key no longer works, so …" with the way to the sheet `ai`.

## 11. The talk files

`tests/unit/ask/talks/*.txt` are read by `talks.test.ts`. They are the contract for the builders, the test of each answer, and once `understand` is there the test of the whole way from the typed line to the answer. A conversation is skipped as long as one of its abilities is still the stand-in.

```
# a comment
@ sam                          the world: who the user is. It holds until the next such line
? How is today?                a question that opens a new conversation
?? Why?                        a question right after the answer above
= day when=2027-01-07          what is understood
> Today is a strong day. …     the answer, on one line
+ day 2027-01-07 level 3       a card; lines below it with two spaces in front belong to it
! save-draft                   the `act` of the reply
- Why? | How is tomorrow?      the next questions
```

- **Worlds**: `sam` (the user of the drawings), and others, alone or together with a space between them (`sam zone=Europe/Berlin`): `no-birthday`, `no-time` (no hour of birth), `no-people` (and no meetings), `new` (a user on the first day: no name, no birthday, nothing written down), `kim` (a coworker Kim Ngo without a birthday), `two-minhs` (also a friend Minh Pham), `ai` (with a key), `now=2027-01-07T17:00`, `zone=Asia/Ho_Chi_Minh`.
- **Understood**: the intent, then `key=value`. `people=dana,minh`, `unknown=Tom`, `unsure=Minh`. `when` is `2027-01-08`, `2027-01-08T15:00`, `2027-01-08T15:00+30`, `2027-01-08/morning`, or with its kind in front `week:2027-01-10..2027-01-16`. `next`, `lunar`, `doubt` and `done` stand without a value. `text="…"` comes last. A field with `*` may hold anything: it is not compared, and the answer does not depend on it. What `offered` and `shown` hold is left out: the runner takes both from the answer before. `near=best-time:ask,person:ask,note` are the guesses of a line that was not understood. Such a line is there for its answer: whether GURU is sure of a line is for `understand` to say, so it is not compared.
- **Cards**: the function `lines` in `talks.ts` writes a card in this form, so a failing test shows two texts to compare. `+ words dana *` takes any words for this person. A draft writes its date with the month first, in both calendars: `draft date lunar 12-10`.
- No chips line means no chips. Spaces are plain: the runner turns no-break spaces into plain ones before it compares.
