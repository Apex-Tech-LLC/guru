/** Plain copy only. IDs stay with their lines when a pool is edited. */
export type When = 'any' | 'work' | 'home'
export interface Line { id: string; text: string; when?: When }
export type DayKind = 'strong' | 'steady' | 'slow'
export type Target = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Ascendant' | 'Midheaven'

export const OPENERS: Record<DayKind, Line[]> = {
  "strong": [
    {
      "id": "opener-strong-01",
      "text": "A good day to ask."
    },
    {
      "id": "opener-strong-02",
      "text": "A day to go first."
    },
    {
      "id": "opener-strong-03",
      "text": "You can begin today."
    },
    {
      "id": "opener-strong-04",
      "text": "Start early today."
    },
    {
      "id": "opener-strong-05",
      "text": "Good timing today."
    },
    {
      "id": "opener-strong-06",
      "text": "Try a new task."
    },
    {
      "id": "opener-strong-07",
      "text": "Make a start today."
    },
    {
      "id": "opener-strong-08",
      "text": "Begin with one task."
    },
    {
      "id": "opener-strong-09",
      "text": "Ready for a start."
    },
    {
      "id": "opener-strong-10",
      "text": "Take the first turn."
    },
    {
      "id": "opener-strong-11",
      "text": "One task can begin."
    },
    {
      "id": "opener-strong-12",
      "text": "Ask early today."
    },
    {
      "id": "opener-strong-13",
      "text": "Choose one new task."
    },
    {
      "id": "opener-strong-14",
      "text": "Prepare, then begin."
    },
    {
      "id": "opener-strong-15",
      "text": "Use today to begin."
    },
    {
      "id": "opener-strong-16",
      "text": "Speak early today."
    },
    {
      "id": "opener-strong-17",
      "text": "Go first today."
    },
    {
      "id": "opener-strong-18",
      "text": "Bring your main task."
    }
  ],
  "steady": [
    {
      "id": "opener-steady-01",
      "text": "An even day."
    },
    {
      "id": "opener-steady-02",
      "text": "A steady day."
    },
    {
      "id": "opener-steady-03",
      "text": "A plain, useful day."
    },
    {
      "id": "opener-steady-04",
      "text": "An ordinary day."
    },
    {
      "id": "opener-steady-05",
      "text": "Keep your usual pace."
    },
    {
      "id": "opener-steady-06",
      "text": "One task at a time."
    },
    {
      "id": "opener-steady-07",
      "text": "No need to rush."
    },
    {
      "id": "opener-steady-08",
      "text": "Continue your plan."
    },
    {
      "id": "opener-steady-09",
      "text": "Use your usual method."
    },
    {
      "id": "opener-steady-10",
      "text": "Stay with one task."
    },
    {
      "id": "opener-steady-11",
      "text": "Finish the next part."
    },
    {
      "id": "opener-steady-12",
      "text": "Follow your plan."
    },
    {
      "id": "opener-steady-13",
      "text": "Do the regular work."
    },
    {
      "id": "opener-steady-14",
      "text": "Choose the next step."
    },
    {
      "id": "opener-steady-15",
      "text": "Set your usual hours."
    },
    {
      "id": "opener-steady-16",
      "text": "Make steady progress."
    },
    {
      "id": "opener-steady-17",
      "text": "Take things in order."
    },
    {
      "id": "opener-steady-18",
      "text": "Work at your pace."
    }
  ],
  "slow": [
    {
      "id": "opener-slow-01",
      "text": "A slower day."
    },
    {
      "id": "opener-slow-02",
      "text": "A quieter day."
    },
    {
      "id": "opener-slow-03",
      "text": "Half speed is fine."
    },
    {
      "id": "opener-slow-04",
      "text": "Keep it small today."
    },
    {
      "id": "opener-slow-05",
      "text": "Save the big request."
    },
    {
      "id": "opener-slow-06",
      "text": "Take your time."
    },
    {
      "id": "opener-slow-07",
      "text": "Less will do today."
    },
    {
      "id": "opener-slow-08",
      "text": "Shorten the list."
    },
    {
      "id": "opener-slow-09",
      "text": "Leave time to rest."
    },
    {
      "id": "opener-slow-10",
      "text": "Finish one small task."
    },
    {
      "id": "opener-slow-11",
      "text": "Choose the easy task."
    },
    {
      "id": "opener-slow-12",
      "text": "No need to hurry."
    },
    {
      "id": "opener-slow-13",
      "text": "Do a little less."
    },
    {
      "id": "opener-slow-14",
      "text": "Use the simpler plan."
    },
    {
      "id": "opener-slow-15",
      "text": "Pause between tasks."
    },
    {
      "id": "opener-slow-16",
      "text": "One thing, then rest."
    },
    {
      "id": "opener-slow-17",
      "text": "Stop at the set time."
    },
    {
      "id": "opener-slow-18",
      "text": "Allow for a break."
    }
  ]
}

export const MOVES: Record<Target, { lean: Line[]; ease: Line[] }> = {
  "Sun": {
    "lean": [
      {
        "id": "lean-sun-01",
        "text": "Put your name on the work you finished.",
        "when": "work"
      },
      {
        "id": "lean-sun-02",
        "text": "Show the work before it is perfect.",
        "when": "work"
      },
      {
        "id": "lean-sun-03",
        "text": "Take the first slot.",
        "when": "work"
      },
      {
        "id": "lean-sun-04",
        "text": "Say what you want in one sentence.",
        "when": "work"
      },
      {
        "id": "lean-sun-05",
        "text": "Choose the film tonight.",
        "when": "home"
      },
      {
        "id": "lean-sun-06",
        "text": "Wear a colour you enjoy.",
        "when": "home"
      },
      {
        "id": "lean-sun-07",
        "text": "Hang up something you made.",
        "when": "home"
      },
      {
        "id": "lean-sun-08",
        "text": "Keep an hour for your own project.",
        "when": "home"
      },
      {
        "id": "lean-sun-09",
        "text": "Name the part you did yourself.",
        "when": "any"
      },
      {
        "id": "lean-sun-10",
        "text": "Offer to go first.",
        "when": "any"
      },
      {
        "id": "lean-sun-11",
        "text": "Present the part you know best.",
        "when": "work"
      },
      {
        "id": "lean-sun-12",
        "text": "Decide when to show your finished drawing.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-sun-01",
        "text": "Listen for the first ten minutes.",
        "when": "any"
      },
      {
        "id": "ease-sun-02",
        "text": "Let someone else go first.",
        "when": "any"
      },
      {
        "id": "ease-sun-03",
        "text": "Save the announcement as a draft.",
        "when": "work"
      },
      {
        "id": "ease-sun-04",
        "text": "Decline the extra task before it is assigned.",
        "when": "work"
      },
      {
        "id": "ease-sun-05",
        "text": "Wear what feels comfortable today.",
        "when": "home"
      },
      {
        "id": "ease-sun-06",
        "text": "Leave the photo unposted.",
        "when": "home"
      },
      {
        "id": "ease-sun-07",
        "text": "Practise before you show anyone.",
        "when": "home"
      },
      {
        "id": "ease-sun-08",
        "text": "Accept a quiet thank-you.",
        "when": "home"
      },
      {
        "id": "ease-sun-09",
        "text": "Ask for feedback on a small part.",
        "when": "any"
      },
      {
        "id": "ease-sun-10",
        "text": "Wait until the draft is checked to share it.",
        "when": "any"
      }
    ]
  },
  "Moon": {
    "lean": [
      {
        "id": "lean-moon-01",
        "text": "Eat lunch away from your desk.",
        "when": "work"
      },
      {
        "id": "lean-moon-02",
        "text": "Ask how they are and wait for the answer.",
        "when": "work"
      },
      {
        "id": "lean-moon-03",
        "text": "Check who has missed their break.",
        "when": "work"
      },
      {
        "id": "lean-moon-04",
        "text": "Leave clear notes for the next shift.",
        "when": "work"
      },
      {
        "id": "lean-moon-05",
        "text": "Cook something that takes an hour.",
        "when": "home"
      },
      {
        "id": "lean-moon-06",
        "text": "Call someone who knew you as a child.",
        "when": "home"
      },
      {
        "id": "lean-moon-07",
        "text": "Change the sheets before you go out.",
        "when": "home"
      },
      {
        "id": "lean-moon-08",
        "text": "Restock the food you reach for first.",
        "when": "home"
      },
      {
        "id": "lean-moon-09",
        "text": "Bring water with you.",
        "when": "any"
      },
      {
        "id": "lean-moon-10",
        "text": "Sit somewhere quiet for a few minutes.",
        "when": "any"
      },
      {
        "id": "lean-moon-11",
        "text": "Protect the break in your shift plan.",
        "when": "work"
      },
      {
        "id": "lean-moon-12",
        "text": "Freeze a portion of what you cook.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-moon-01",
        "text": "Go home on time.",
        "when": "work"
      },
      {
        "id": "ease-moon-02",
        "text": "Say you are tired before the conversation.",
        "when": "any"
      },
      {
        "id": "ease-moon-03",
        "text": "Take your full break.",
        "when": "work"
      },
      {
        "id": "ease-moon-04",
        "text": "Cover only the shift you agreed to.",
        "when": "work"
      },
      {
        "id": "ease-moon-05",
        "text": "Heat something you already have.",
        "when": "home"
      },
      {
        "id": "ease-moon-06",
        "text": "Lower the sound for a while.",
        "when": "home"
      },
      {
        "id": "ease-moon-07",
        "text": "Leave the washing until morning.",
        "when": "home"
      },
      {
        "id": "ease-moon-08",
        "text": "Keep bedtime free of errands.",
        "when": "home"
      },
      {
        "id": "ease-moon-09",
        "text": "Drink some water before the next task.",
        "when": "any"
      },
      {
        "id": "ease-moon-10",
        "text": "Turn off one unnecessary reminder.",
        "when": "any"
      }
    ]
  },
  "Mercury": {
    "lean": [
      {
        "id": "lean-mercury-01",
        "text": "Send the message you have drafted twice.",
        "when": "work"
      },
      {
        "id": "lean-mercury-02",
        "text": "Get the number in writing.",
        "when": "work"
      },
      {
        "id": "lean-mercury-03",
        "text": "Clear the five oldest emails.",
        "when": "work"
      },
      {
        "id": "lean-mercury-04",
        "text": "Explain it out loud to one person.",
        "when": "work"
      },
      {
        "id": "lean-mercury-05",
        "text": "Check when the library closes.",
        "when": "home"
      },
      {
        "id": "lean-mercury-06",
        "text": "Write the shopping list before leaving.",
        "when": "home"
      },
      {
        "id": "lean-mercury-07",
        "text": "Label the spare keys.",
        "when": "home"
      },
      {
        "id": "lean-mercury-08",
        "text": "Read the label before using the new cleaner.",
        "when": "home"
      },
      {
        "id": "lean-mercury-09",
        "text": "Confirm the date before saying yes.",
        "when": "any"
      },
      {
        "id": "lean-mercury-10",
        "text": "Save the address where you can find it.",
        "when": "any"
      },
      {
        "id": "lean-mercury-11",
        "text": "Summarise the decision in the meeting notes.",
        "when": "work"
      },
      {
        "id": "lean-mercury-12",
        "text": "Compare the opening hours for your errands.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-mercury-01",
        "text": "Answer tomorrow, after another read.",
        "when": "any"
      },
      {
        "id": "ease-mercury-02",
        "text": "Read it once more before you send it.",
        "when": "any"
      },
      {
        "id": "ease-mercury-03",
        "text": "Copy the number rather than remembering it.",
        "when": "work"
      },
      {
        "id": "ease-mercury-04",
        "text": "Close the tabs unrelated to this task.",
        "when": "work"
      },
      {
        "id": "ease-mercury-05",
        "text": "Use a list for the errands.",
        "when": "home"
      },
      {
        "id": "ease-mercury-06",
        "text": "Check the label before opening a packet.",
        "when": "home"
      },
      {
        "id": "ease-mercury-07",
        "text": "Leave the group chat muted for an hour.",
        "when": "home"
      },
      {
        "id": "ease-mercury-08",
        "text": "Repeat the address back.",
        "when": "home"
      },
      {
        "id": "ease-mercury-09",
        "text": "Save a copy before changing the file.",
        "when": "any"
      },
      {
        "id": "ease-mercury-10",
        "text": "Put the instructions beside the parts.",
        "when": "any"
      }
    ]
  },
  "Venus": {
    "lean": [
      {
        "id": "lean-venus-01",
        "text": "Make the request you keep putting off.",
        "when": "work"
      },
      {
        "id": "lean-venus-02",
        "text": "Thank one person by name.",
        "when": "work"
      },
      {
        "id": "lean-venus-03",
        "text": "Say your price, then stop talking.",
        "when": "work"
      },
      {
        "id": "lean-venus-04",
        "text": "Credit the person who made the job easier.",
        "when": "work"
      },
      {
        "id": "lean-venus-05",
        "text": "Fix the one thing at home that annoys you.",
        "when": "home"
      },
      {
        "id": "lean-venus-06",
        "text": "Mend the pocket before it tears further.",
        "when": "home"
      },
      {
        "id": "lean-venus-07",
        "text": "Use the bowl you save for visitors.",
        "when": "home"
      },
      {
        "id": "lean-venus-08",
        "text": "Check the receipt while you still have it.",
        "when": "home"
      },
      {
        "id": "lean-venus-09",
        "text": "Choose something you already own.",
        "when": "any"
      },
      {
        "id": "lean-venus-10",
        "text": "Return what you borrowed.",
        "when": "any"
      },
      {
        "id": "lean-venus-11",
        "text": "Check the rate before accepting more work.",
        "when": "work"
      },
      {
        "id": "lean-venus-12",
        "text": "Arrange the things you use within easy reach.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-venus-01",
        "text": "Wait a day before you buy it.",
        "when": "any"
      },
      {
        "id": "ease-venus-02",
        "text": "Leave the money talk for later this week.",
        "when": "any"
      },
      {
        "id": "ease-venus-03",
        "text": "Quote only for the job in front of you.",
        "when": "work"
      },
      {
        "id": "ease-venus-04",
        "text": "Check the refund rules before agreeing.",
        "when": "work"
      },
      {
        "id": "ease-venus-05",
        "text": "Use up what is already in the cupboard.",
        "when": "home"
      },
      {
        "id": "ease-venus-06",
        "text": "Wash the old shirt before replacing it.",
        "when": "home"
      },
      {
        "id": "ease-venus-07",
        "text": "Offer thanks without buying anything.",
        "when": "home"
      },
      {
        "id": "ease-venus-08",
        "text": "Borrow before you buy.",
        "when": "home"
      },
      {
        "id": "ease-venus-09",
        "text": "Review the basket before paying.",
        "when": "any"
      },
      {
        "id": "ease-venus-10",
        "text": "Choose the free version while you try it.",
        "when": "any"
      }
    ]
  },
  "Mars": {
    "lean": [
      {
        "id": "lean-mars-01",
        "text": "Do the hardest task before ten.",
        "when": "work"
      },
      {
        "id": "lean-mars-02",
        "text": "Make the call you keep avoiding.",
        "when": "work"
      },
      {
        "id": "lean-mars-03",
        "text": "Walk to the meeting.",
        "when": "work"
      },
      {
        "id": "lean-mars-04",
        "text": "Say where you disagree, early.",
        "when": "work"
      },
      {
        "id": "lean-mars-05",
        "text": "Clear the drawer that jams.",
        "when": "home"
      },
      {
        "id": "lean-mars-06",
        "text": "Tackle the stuck lid with the right tool.",
        "when": "home"
      },
      {
        "id": "lean-mars-07",
        "text": "Move the obstacle by the door.",
        "when": "home"
      },
      {
        "id": "lean-mars-08",
        "text": "Scrub the pan you left soaking.",
        "when": "home"
      },
      {
        "id": "lean-mars-09",
        "text": "Start with the awkward part.",
        "when": "any"
      },
      {
        "id": "lean-mars-10",
        "text": "Stop the timer when you need a break.",
        "when": "any"
      },
      {
        "id": "lean-mars-11",
        "text": "Finish the difficult part before the meeting.",
        "when": "work"
      },
      {
        "id": "lean-mars-12",
        "text": "Empty the bag you have left by the door.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-mars-01",
        "text": "Take a walk before you reply.",
        "when": "any"
      },
      {
        "id": "ease-mars-02",
        "text": "Let one small argument go.",
        "when": "any"
      },
      {
        "id": "ease-mars-03",
        "text": "Pause the machine before clearing the jam.",
        "when": "work"
      },
      {
        "id": "ease-mars-04",
        "text": "Write your objection before the meeting.",
        "when": "work"
      },
      {
        "id": "ease-mars-05",
        "text": "Soak the pot instead of scrubbing harder.",
        "when": "home"
      },
      {
        "id": "ease-mars-06",
        "text": "Break the heavy job into smaller loads.",
        "when": "home"
      },
      {
        "id": "ease-mars-07",
        "text": "Sit down before making the difficult call.",
        "when": "home"
      },
      {
        "id": "ease-mars-08",
        "text": "Give the sore part a rest.",
        "when": "home"
      },
      {
        "id": "ease-mars-09",
        "text": "Use the smaller tool for the awkward part.",
        "when": "any"
      },
      {
        "id": "ease-mars-10",
        "text": "Leave enough time to do the task safely.",
        "when": "any"
      }
    ]
  },
  "Jupiter": {
    "lean": [
      {
        "id": "lean-jupiter-01",
        "text": "Ask for twice the time you think you need.",
        "when": "work"
      },
      {
        "id": "lean-jupiter-02",
        "text": "Propose the bigger version.",
        "when": "work"
      },
      {
        "id": "lean-jupiter-03",
        "text": "Introduce two people who should meet.",
        "when": "work"
      },
      {
        "id": "lean-jupiter-04",
        "text": "Apply for a role with something new to learn.",
        "when": "work"
      },
      {
        "id": "lean-jupiter-05",
        "text": "Check the cost of the trip before booking.",
        "when": "home"
      },
      {
        "id": "lean-jupiter-06",
        "text": "Borrow a book on something unfamiliar.",
        "when": "home"
      },
      {
        "id": "lean-jupiter-07",
        "text": "Visit the place you usually pass.",
        "when": "home"
      },
      {
        "id": "lean-jupiter-08",
        "text": "Learn one recipe from someone you know.",
        "when": "home"
      },
      {
        "id": "lean-jupiter-09",
        "text": "Try the free lesson.",
        "when": "any"
      },
      {
        "id": "lean-jupiter-10",
        "text": "Share a useful contact, with permission.",
        "when": "any"
      },
      {
        "id": "lean-jupiter-11",
        "text": "Request a lesson on the unfamiliar equipment.",
        "when": "work"
      },
      {
        "id": "lean-jupiter-12",
        "text": "Find a free talk about something new to you.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-jupiter-01",
        "text": "Promise half of what you want to promise.",
        "when": "any"
      },
      {
        "id": "ease-jupiter-02",
        "text": "Leave one evening empty.",
        "when": "any"
      },
      {
        "id": "ease-jupiter-03",
        "text": "Keep the proposal to its original size.",
        "when": "work"
      },
      {
        "id": "ease-jupiter-04",
        "text": "Decline the second shift if you need rest.",
        "when": "work"
      },
      {
        "id": "ease-jupiter-05",
        "text": "Read the travel rules before booking.",
        "when": "home"
      },
      {
        "id": "ease-jupiter-06",
        "text": "Choose one place to visit.",
        "when": "home"
      },
      {
        "id": "ease-jupiter-07",
        "text": "Try a sample before ordering the full size.",
        "when": "home"
      },
      {
        "id": "ease-jupiter-08",
        "text": "Save the course page for another day.",
        "when": "home"
      },
      {
        "id": "ease-jupiter-09",
        "text": "Check the full timetable before enrolling.",
        "when": "any"
      },
      {
        "id": "ease-jupiter-10",
        "text": "Say when your offer of help ends.",
        "when": "any"
      }
    ]
  },
  "Saturn": {
    "lean": [
      {
        "id": "lean-saturn-01",
        "text": "Block two hours and shut the door.",
        "when": "work"
      },
      {
        "id": "lean-saturn-02",
        "text": "Read the contract to the last page.",
        "when": "work"
      },
      {
        "id": "lean-saturn-03",
        "text": "Cancel one meeting you do not need.",
        "when": "work"
      },
      {
        "id": "lean-saturn-04",
        "text": "Repair the thing you keep patching.",
        "when": "work"
      },
      {
        "id": "lean-saturn-05",
        "text": "Tighten the loose handle.",
        "when": "home"
      },
      {
        "id": "lean-saturn-06",
        "text": "Sort the papers in the kitchen pile.",
        "when": "home"
      },
      {
        "id": "lean-saturn-07",
        "text": "Cancel the subscription you stopped using.",
        "when": "home"
      },
      {
        "id": "lean-saturn-08",
        "text": "Put the repair date on the calendar.",
        "when": "home"
      },
      {
        "id": "lean-saturn-09",
        "text": "Set a stopping time before you start.",
        "when": "any"
      },
      {
        "id": "lean-saturn-10",
        "text": "Decline the extra task you cannot finish.",
        "when": "any"
      },
      {
        "id": "lean-saturn-11",
        "text": "Confirm when the equipment needs maintenance.",
        "when": "work"
      },
      {
        "id": "lean-saturn-12",
        "text": "Remove old batteries from unused devices.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-saturn-01",
        "text": "One task at a time, then cross it off.",
        "when": "any"
      },
      {
        "id": "ease-saturn-02",
        "text": "Finish what is already on your desk.",
        "when": "work"
      },
      {
        "id": "ease-saturn-03",
        "text": "Mark where you stopped for the next shift.",
        "when": "work"
      },
      {
        "id": "ease-saturn-04",
        "text": "Ask which deadline can move.",
        "when": "work"
      },
      {
        "id": "ease-saturn-05",
        "text": "Leave one shelf unsorted.",
        "when": "home"
      },
      {
        "id": "ease-saturn-06",
        "text": "Repair one hinge, then put the tools away.",
        "when": "home"
      },
      {
        "id": "ease-saturn-07",
        "text": "Use the existing method today.",
        "when": "home"
      },
      {
        "id": "ease-saturn-08",
        "text": "Stop when the allotted hour ends.",
        "when": "home"
      },
      {
        "id": "ease-saturn-09",
        "text": "Keep the repair within the hour you set.",
        "when": "any"
      },
      {
        "id": "ease-saturn-10",
        "text": "Choose the one job that must finish today.",
        "when": "any"
      }
    ]
  },
  "Ascendant": {
    "lean": [
      {
        "id": "lean-ascendant-01",
        "text": "Introduce yourself first.",
        "when": "work"
      },
      {
        "id": "lean-ascendant-02",
        "text": "Practise the first sentence of your proposal.",
        "when": "work"
      },
      {
        "id": "lean-ascendant-03",
        "text": "Arrive with the right name written down.",
        "when": "work"
      },
      {
        "id": "lean-ascendant-04",
        "text": "Ask for the equipment you need.",
        "when": "work"
      },
      {
        "id": "lean-ascendant-05",
        "text": "Wear the jacket you like best.",
        "when": "home"
      },
      {
        "id": "lean-ascendant-06",
        "text": "Book the checkup you keep moving.",
        "when": "home"
      },
      {
        "id": "lean-ascendant-07",
        "text": "Prepare clothes that feel comfortable.",
        "when": "home"
      },
      {
        "id": "lean-ascendant-08",
        "text": "Try the new route in daylight.",
        "when": "home"
      },
      {
        "id": "lean-ascendant-09",
        "text": "Tell someone how to say your name.",
        "when": "any"
      },
      {
        "id": "lean-ascendant-10",
        "text": "Keep your introduction to one sentence.",
        "when": "any"
      },
      {
        "id": "lean-ascendant-11",
        "text": "Test the microphone before the first call.",
        "when": "work"
      },
      {
        "id": "lean-ascendant-12",
        "text": "Write the appointment time on the calendar.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-ascendant-01",
        "text": "Arrive early and sit near the door.",
        "when": "any"
      },
      {
        "id": "ease-ascendant-02",
        "text": "Say no to one invitation.",
        "when": "any"
      },
      {
        "id": "ease-ascendant-03",
        "text": "Bring notes to the introduction.",
        "when": "work"
      },
      {
        "id": "ease-ascendant-04",
        "text": "Let a colleague explain the new process.",
        "when": "work"
      },
      {
        "id": "ease-ascendant-05",
        "text": "Take the familiar route today.",
        "when": "home"
      },
      {
        "id": "ease-ascendant-06",
        "text": "Choose shoes you can stay in.",
        "when": "home"
      },
      {
        "id": "ease-ascendant-07",
        "text": "Keep the visit short if you need to.",
        "when": "home"
      },
      {
        "id": "ease-ascendant-08",
        "text": "Keep the introduction brief.",
        "when": "home"
      },
      {
        "id": "ease-ascendant-09",
        "text": "Tell the organiser if you need a quiet seat.",
        "when": "any"
      },
      {
        "id": "ease-ascendant-10",
        "text": "Allow more time for the first visit.",
        "when": "any"
      }
    ]
  },
  "Midheaven": {
    "lean": [
      {
        "id": "lean-midheaven-01",
        "text": "Tell your boss what you finished this week.",
        "when": "work"
      },
      {
        "id": "lean-midheaven-02",
        "text": "Update the page people judge your work by.",
        "when": "work"
      },
      {
        "id": "lean-midheaven-03",
        "text": "Ask what a good year would look like.",
        "when": "work"
      },
      {
        "id": "lean-midheaven-04",
        "text": "Save an example of your best work.",
        "when": "work"
      },
      {
        "id": "lean-midheaven-05",
        "text": "Choose a course before opening more tabs.",
        "when": "home"
      },
      {
        "id": "lean-midheaven-06",
        "text": "List the skills your hobby has taught you.",
        "when": "home"
      },
      {
        "id": "lean-midheaven-07",
        "text": "Spend an hour on your application.",
        "when": "home"
      },
      {
        "id": "lean-midheaven-08",
        "text": "Read the entry rules for that qualification.",
        "when": "home"
      },
      {
        "id": "lean-midheaven-09",
        "text": "Keep a copy of the praise you received.",
        "when": "any"
      },
      {
        "id": "lean-midheaven-10",
        "text": "Tell someone what you want to learn next.",
        "when": "any"
      },
      {
        "id": "lean-midheaven-11",
        "text": "Request feedback on one completed task.",
        "when": "work"
      },
      {
        "id": "lean-midheaven-12",
        "text": "Choose someone to ask about the course.",
        "when": "home"
      }
    ],
    "ease": [
      {
        "id": "ease-midheaven-01",
        "text": "Do the plain part of the job well.",
        "when": "work"
      },
      {
        "id": "ease-midheaven-02",
        "text": "Keep the big news for a better day.",
        "when": "work"
      },
      {
        "id": "ease-midheaven-03",
        "text": "Finish the handover before the new proposal.",
        "when": "work"
      },
      {
        "id": "ease-midheaven-04",
        "text": "Keep the evidence; skip the argument.",
        "when": "work"
      },
      {
        "id": "ease-midheaven-05",
        "text": "File the certificate where you can find it.",
        "when": "home"
      },
      {
        "id": "ease-midheaven-06",
        "text": "Check the application after a night's rest.",
        "when": "home"
      },
      {
        "id": "ease-midheaven-07",
        "text": "Practise a skill without posting the result.",
        "when": "home"
      },
      {
        "id": "ease-midheaven-08",
        "text": "Pick a smaller lesson today.",
        "when": "home"
      },
      {
        "id": "ease-midheaven-09",
        "text": "Ask which part of the job is urgent.",
        "when": "any"
      },
      {
        "id": "ease-midheaven-10",
        "text": "Store the latest version of your work.",
        "when": "any"
      }
    ]
  }
}

export const SKIPS: Record<Target, Line[]> = {
  "Sun": [
    {
      "id": "skip-sun-01",
      "text": "Explaining yourself three times."
    },
    {
      "id": "skip-sun-02",
      "text": "Filling a silence."
    },
    {
      "id": "skip-sun-03",
      "text": "Taking credit for someone else's work."
    },
    {
      "id": "skip-sun-04",
      "text": "Another announcement before the work is done."
    },
    {
      "id": "skip-sun-05",
      "text": "Apologising before you introduce yourself."
    },
    {
      "id": "skip-sun-06",
      "text": "Winning an argument nobody is having."
    },
    {
      "id": "skip-sun-07",
      "text": "Checking reactions every five minutes."
    },
    {
      "id": "skip-sun-08",
      "text": "A speech where a sentence would do."
    },
    {
      "id": "skip-sun-09",
      "text": "Interrupting to explain your own contribution."
    },
    {
      "id": "skip-sun-10",
      "text": "Changing your work only to get a reaction."
    }
  ],
  "Moon": [
    {
      "id": "skip-moon-01",
      "text": "A second coffee at four."
    },
    {
      "id": "skip-moon-02",
      "text": "Skipping lunch to finish more work."
    },
    {
      "id": "skip-moon-03",
      "text": "Reading messages in bed."
    },
    {
      "id": "skip-moon-04",
      "text": "Guessing why someone sounds tired."
    },
    {
      "id": "skip-moon-05",
      "text": "Solving everyone's problems before breakfast."
    },
    {
      "id": "skip-moon-06",
      "text": "Noise through the whole break."
    },
    {
      "id": "skip-moon-07",
      "text": "Another errand when you need to rest."
    },
    {
      "id": "skip-moon-08",
      "text": "A family argument by text."
    },
    {
      "id": "skip-moon-09",
      "text": "Filling the break with another task."
    },
    {
      "id": "skip-moon-10",
      "text": "Answering every message during a meal."
    }
  ],
  "Mercury": [
    {
      "id": "skip-mercury-01",
      "text": "Answering before you have read it twice."
    },
    {
      "id": "skip-mercury-02",
      "text": "Long message threads after 4 pm."
    },
    {
      "id": "skip-mercury-03",
      "text": "Promising a date you have not checked."
    },
    {
      "id": "skip-mercury-04",
      "text": "Numbers copied from memory."
    },
    {
      "id": "skip-mercury-05",
      "text": "Sending the attachment without opening it."
    },
    {
      "id": "skip-mercury-06",
      "text": "Five questions in one message."
    },
    {
      "id": "skip-mercury-07",
      "text": "Replying to the wrong thread."
    },
    {
      "id": "skip-mercury-08",
      "text": "Instructions passed through three people."
    },
    {
      "id": "skip-mercury-09",
      "text": "An address saved without the building number."
    },
    {
      "id": "skip-mercury-10",
      "text": "Relying on an old copy of the schedule."
    }
  ],
  "Venus": [
    {
      "id": "skip-venus-01",
      "text": "Big purchases after dinner."
    },
    {
      "id": "skip-venus-02",
      "text": "Agreeing to a price you have not added up."
    },
    {
      "id": "skip-venus-03",
      "text": "Shopping because the basket is nearly full."
    },
    {
      "id": "skip-venus-04",
      "text": "An offer made out of politeness."
    },
    {
      "id": "skip-venus-05",
      "text": "Comparing your room to a photograph."
    },
    {
      "id": "skip-venus-06",
      "text": "Another gift instead of an apology."
    },
    {
      "id": "skip-venus-07",
      "text": "Borrowing without asking first."
    },
    {
      "id": "skip-venus-08",
      "text": "Thanking the group and missing the helper."
    },
    {
      "id": "skip-venus-09",
      "text": "A discount on something you do not need."
    },
    {
      "id": "skip-venus-10",
      "text": "Replacing something before checking the repair."
    }
  ],
  "Mars": [
    {
      "id": "skip-mars-01",
      "text": "Arguing while holding the tools."
    },
    {
      "id": "skip-mars-02",
      "text": "Rushing the part with a warning label."
    },
    {
      "id": "skip-mars-03",
      "text": "Another reply while you're still angry."
    },
    {
      "id": "skip-mars-04",
      "text": "A dare that leaves you sore."
    },
    {
      "id": "skip-mars-05",
      "text": "Interrupting before the objection is clear."
    },
    {
      "id": "skip-mars-06",
      "text": "Carrying everything in one trip."
    },
    {
      "id": "skip-mars-07",
      "text": "Starting a repair without turning it off."
    },
    {
      "id": "skip-mars-08",
      "text": "Proving a point after everyone agrees."
    },
    {
      "id": "skip-mars-09",
      "text": "Using the wrong tool to save a minute."
    },
    {
      "id": "skip-mars-10",
      "text": "Continuing after you have asked for a pause."
    }
  ],
  "Jupiter": [
    {
      "id": "skip-jupiter-01",
      "text": "Agreeing before checking the cost."
    },
    {
      "id": "skip-jupiter-02",
      "text": "Several new projects in one afternoon."
    },
    {
      "id": "skip-jupiter-03",
      "text": "A promise made for someone else."
    },
    {
      "id": "skip-jupiter-04",
      "text": "Booking without reading the cancellation rules."
    },
    {
      "id": "skip-jupiter-05",
      "text": "Adding a week to an already late plan."
    },
    {
      "id": "skip-jupiter-06",
      "text": "Another course before opening the first."
    },
    {
      "id": "skip-jupiter-07",
      "text": "Teaching what you have only skimmed."
    },
    {
      "id": "skip-jupiter-08",
      "text": "An offer that leaves you no way to stop."
    },
    {
      "id": "skip-jupiter-09",
      "text": "Offering every free hour in the week."
    },
    {
      "id": "skip-jupiter-10",
      "text": "Assuming a trial has no later charge."
    }
  ],
  "Saturn": [
    {
      "id": "skip-saturn-01",
      "text": "Reopening what was settled last week."
    },
    {
      "id": "skip-saturn-02",
      "text": "Keeping a rule nobody can explain."
    },
    {
      "id": "skip-saturn-03",
      "text": "Another patch on the same broken part."
    },
    {
      "id": "skip-saturn-04",
      "text": "A deadline with no time for a break."
    },
    {
      "id": "skip-saturn-05",
      "text": "Doing the whole job twice to be safe."
    },
    {
      "id": "skip-saturn-06",
      "text": "Storing papers you can already find online."
    },
    {
      "id": "skip-saturn-07",
      "text": "Accepting a duty with no stopping point."
    },
    {
      "id": "skip-saturn-08",
      "text": "Working past the time you agreed."
    },
    {
      "id": "skip-saturn-09",
      "text": "A plan with no time for maintenance."
    },
    {
      "id": "skip-saturn-10",
      "text": "Renewing an agreement without reading it."
    }
  ],
  "Ascendant": [
    {
      "id": "skip-ascendant-01",
      "text": "An introduction longer than the visit."
    },
    {
      "id": "skip-ascendant-02",
      "text": "Wearing the shoes that hurt."
    },
    {
      "id": "skip-ascendant-03",
      "text": "Guessing someone's name instead of asking."
    },
    {
      "id": "skip-ascendant-04",
      "text": "Another invitation you already dread."
    },
    {
      "id": "skip-ascendant-05",
      "text": "Hiding a need to seem easygoing."
    },
    {
      "id": "skip-ascendant-06",
      "text": "Arriving without checking the entrance."
    },
    {
      "id": "skip-ascendant-07",
      "text": "Apologising for how your name is said."
    },
    {
      "id": "skip-ascendant-08",
      "text": "A new route with no time to spare."
    },
    {
      "id": "skip-ascendant-09",
      "text": "Guessing the access arrangements."
    },
    {
      "id": "skip-ascendant-10",
      "text": "Pretending you heard the introduction clearly."
    }
  ],
  "Midheaven": [
    {
      "id": "skip-midheaven-01",
      "text": "Comparing your first attempt to their tenth."
    },
    {
      "id": "skip-midheaven-02",
      "text": "A new title with the same unpaid duties."
    },
    {
      "id": "skip-midheaven-03",
      "text": "Changing your plan after one comment."
    },
    {
      "id": "skip-midheaven-04",
      "text": "Another edit after the deadline."
    },
    {
      "id": "skip-midheaven-05",
      "text": "Publishing work you have not checked."
    },
    {
      "id": "skip-midheaven-06",
      "text": "Measuring the week by one bad hour."
    },
    {
      "id": "skip-midheaven-07",
      "text": "Taking every comment as a reason to change."
    },
    {
      "id": "skip-midheaven-08",
      "text": "A qualification with no clear use for you."
    },
    {
      "id": "skip-midheaven-09",
      "text": "Naming a referee without asking them first."
    },
    {
      "id": "skip-midheaven-10",
      "text": "An application sent to the wrong address."
    }
  ]
}

export const TOMORROW: Record<DayKind, Line[]> = {
  "strong": [
    {
      "id": "tomorrow-strong-01",
      "text": "Tomorrow is a good one. Set things out tonight."
    },
    {
      "id": "tomorrow-strong-02",
      "text": "Choose the task to start tomorrow."
    },
    {
      "id": "tomorrow-strong-03",
      "text": "A good day ahead. Prepare your main request."
    },
    {
      "id": "tomorrow-strong-04",
      "text": "Prepare one example for tomorrow."
    },
    {
      "id": "tomorrow-strong-05",
      "text": "Try tomorrow. Keep the draft handy."
    },
    {
      "id": "tomorrow-strong-06",
      "text": "Start early tomorrow. Leave the morning free."
    },
    {
      "id": "tomorrow-strong-07",
      "text": "Check who can approve tomorrow's request."
    },
    {
      "id": "tomorrow-strong-08",
      "text": "Cancel an unnecessary reminder before tomorrow."
    },
    {
      "id": "tomorrow-strong-09",
      "text": "Keep the address ready for tomorrow."
    },
    {
      "id": "tomorrow-strong-10",
      "text": "Tomorrow is useful for starting. Pick one task."
    }
  ],
  "steady": [
    {
      "id": "tomorrow-steady-01",
      "text": "An even day tomorrow."
    },
    {
      "id": "tomorrow-steady-02",
      "text": "Tomorrow suits your usual tasks."
    },
    {
      "id": "tomorrow-steady-03",
      "text": "Keep tomorrow's plan to one page."
    },
    {
      "id": "tomorrow-steady-04",
      "text": "Leave the next step ready for morning."
    },
    {
      "id": "tomorrow-steady-05",
      "text": "No need to plan every minute of tomorrow."
    },
    {
      "id": "tomorrow-steady-06",
      "text": "Set a finishing time for tomorrow."
    },
    {
      "id": "tomorrow-steady-07",
      "text": "Continue the same task tomorrow if needed."
    },
    {
      "id": "tomorrow-steady-08",
      "text": "Allow the usual time for tomorrow's errands."
    },
    {
      "id": "tomorrow-steady-09",
      "text": "Choose a realistic finishing point for tomorrow."
    },
    {
      "id": "tomorrow-steady-10",
      "text": "Write tomorrow's appointment somewhere visible."
    }
  ],
  "slow": [
    {
      "id": "tomorrow-slow-01",
      "text": "Tomorrow is slower. Leave a gap after lunch."
    },
    {
      "id": "tomorrow-slow-02",
      "text": "Keep tomorrow's list short."
    },
    {
      "id": "tomorrow-slow-03",
      "text": "Save a simple meal for tomorrow."
    },
    {
      "id": "tomorrow-slow-04",
      "text": "Leave the extra errand off tomorrow's list."
    },
    {
      "id": "tomorrow-slow-05",
      "text": "Prepare the easy version for morning."
    },
    {
      "id": "tomorrow-slow-06",
      "text": "Leave time for a break tomorrow."
    },
    {
      "id": "tomorrow-slow-07",
      "text": "Plan a shorter session for tomorrow."
    },
    {
      "id": "tomorrow-slow-08",
      "text": "Check tomorrow's opening hours before leaving."
    },
    {
      "id": "tomorrow-slow-09",
      "text": "Choose a task you can finish in stages tomorrow."
    },
    {
      "id": "tomorrow-slow-10",
      "text": "Tomorrow needs less rushing. Check the route."
    }
  ]
}
