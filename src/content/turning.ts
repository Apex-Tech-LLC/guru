import type { Line } from './day'
export type TurningKind = 'new-moon' | 'full-moon' | 'season' | 'check-start' | 'check-end' | 'sun-eclipse' | 'moon-eclipse'
export type YearTone = 'open' | 'test' | 'mixed' | 'quiet'

export const TURNING: Record<TurningKind, { title: string; lines: Line[] }> = {
  "new-moon": {
    "title": "A small beginning",
    "lines": [
      {
        "id": "turn-new-01",
        "text": "Start one small thing this week."
      },
      {
        "id": "turn-new-02",
        "text": "Choose a task you can try without making a long promise."
      },
      {
        "id": "turn-new-03",
        "text": "Prepare the tools for something you want to begin."
      },
      {
        "id": "turn-new-04",
        "text": "Write down the first step rather than the whole plan."
      },
      {
        "id": "turn-new-05",
        "text": "Give a new routine a short trial, with a date to review it."
      },
      {
        "id": "turn-new-06",
        "text": "Keep the first attempt small enough to finish."
      }
    ]
  },
  "full-moon": {
    "title": "Time to finish",
    "lines": [
      {
        "id": "turn-full-01",
        "text": "Look at what you started two weeks ago. Finish it or stop it."
      },
      {
        "id": "turn-full-02",
        "text": "Review the work already done before starting another version."
      },
      {
        "id": "turn-full-03",
        "text": "Check which unfinished task is closest to being useful."
      },
      {
        "id": "turn-full-04",
        "text": "Choose what to complete and what no longer needs doing."
      },
      {
        "id": "turn-full-05",
        "text": "Put the finished work where you can find it again."
      },
      {
        "id": "turn-full-06",
        "text": "Close the task with a note about anything still outstanding."
      }
    ]
  },
  "season": {
    "title": "A change of focus",
    "lines": [
      {
        "id": "turn-season-01",
        "text": "Review the next month before filling the empty dates."
      },
      {
        "id": "turn-season-02",
        "text": "Choose a regular task to keep through the coming month."
      },
      {
        "id": "turn-season-03",
        "text": "Make time to review the routine you started last month."
      },
      {
        "id": "turn-season-04",
        "text": "Check whether the plan still fits your available hours."
      },
      {
        "id": "turn-season-05",
        "text": "Set one practical aim for the next few weeks."
      },
      {
        "id": "turn-season-06",
        "text": "Leave one part of the month unplanned for now."
      }
    ]
  },
  "check-start": {
    "title": "Weeks for checking details",
    "lines": [
      {
        "id": "turn-check-start-01",
        "text": "Confirm dates, addresses and amounts until {until}."
      },
      {
        "id": "turn-check-start-02",
        "text": "Keep a copy of each changed agreement until {until}."
      },
      {
        "id": "turn-check-start-03",
        "text": "Read attachments before sending them during the weeks until {until}."
      },
      {
        "id": "turn-check-start-04",
        "text": "Check the latest version of each plan until {until}."
      },
      {
        "id": "turn-check-start-05",
        "text": "Allow time for a second read before {until}."
      },
      {
        "id": "turn-check-start-06",
        "text": "Write changes beside the original dates until {until}."
      }
    ]
  },
  "check-end": {
    "title": "Review the changes",
    "lines": [
      {
        "id": "turn-check-end-01",
        "text": "Check which revised dates are now confirmed."
      },
      {
        "id": "turn-check-end-02",
        "text": "Read the final agreement beside your earlier notes."
      },
      {
        "id": "turn-check-end-03",
        "text": "Confirm the next step before restarting the paused task."
      },
      {
        "id": "turn-check-end-04",
        "text": "Clear out old copies after saving the agreed version."
      },
      {
        "id": "turn-check-end-05",
        "text": "Ask whether the appointment time has stayed the same."
      },
      {
        "id": "turn-check-end-06",
        "text": "Keep a record of what changed before putting the papers away."
      }
    ]
  },
  "sun-eclipse": {
    "title": "Time before a big decision",
    "lines": [
      {
        "id": "turn-sun-eclipse-01",
        "text": "Wait a few days before the big decision, if the deadline allows."
      },
      {
        "id": "turn-sun-eclipse-02",
        "text": "Keep the decision open while you check the missing information."
      },
      {
        "id": "turn-sun-eclipse-03",
        "text": "Ask for more time rather than guessing an important detail."
      },
      {
        "id": "turn-sun-eclipse-04",
        "text": "Write the options down and return after a pause."
      },
      {
        "id": "turn-sun-eclipse-05",
        "text": "Save the announcement until you have checked the facts."
      },
      {
        "id": "turn-sun-eclipse-06",
        "text": "Review what is reversible before making the change."
      }
    ]
  },
  "moon-eclipse": {
    "title": "A pause to review",
    "lines": [
      {
        "id": "turn-moon-eclipse-01",
        "text": "Allow a few days before deciding what this means for the plan."
      },
      {
        "id": "turn-moon-eclipse-02",
        "text": "Look at the full account before drawing a conclusion."
      },
      {
        "id": "turn-moon-eclipse-03",
        "text": "Separate the part you know from the part you still need to ask."
      },
      {
        "id": "turn-moon-eclipse-04",
        "text": "Give the unfinished conversation a time to continue."
      },
      {
        "id": "turn-moon-eclipse-05",
        "text": "Check what still matters after the first reaction has passed."
      },
      {
        "id": "turn-moon-eclipse-06",
        "text": "Keep the notes until you are ready to review the whole decision."
      }
    ]
  }
}

export const YEAR: Record<YearTone, Line[]> = {
  "open": [
    {
      "id": "year-open-01",
      "text": "More chances until {until}. Choose two and finish them."
    },
    {
      "id": "year-open-02",
      "text": "Use the months before {until} to try one larger plan."
    },
    {
      "id": "year-open-03",
      "text": "Prepare your main request before {until}, with the details written down."
    },
    {
      "id": "year-open-04",
      "text": "Choose a skill to practise regularly through {until}."
    },
    {
      "id": "year-open-05",
      "text": "Leave time for a new task before {until}; check the hours it needs."
    }
  ],
  "test": [
    {
      "id": "year-test-01",
      "text": "A demanding stretch begins in {from}. Make fewer promises and keep them."
    },
    {
      "id": "year-test-02",
      "text": "Review your regular duties before {from}. Decide what you can complete."
    },
    {
      "id": "year-test-03",
      "text": "Leave time for unfinished work from {from}."
    },
    {
      "id": "year-test-04",
      "text": "Check long agreements before {from}, especially the ending dates."
    },
    {
      "id": "year-test-05",
      "text": "Plan shorter working lists from {from}, with time left for repairs."
    }
  ],
  "mixed": [
    {
      "id": "year-mixed-01",
      "text": "Use the months before {until} to begin. From {from}, finish what you started."
    },
    {
      "id": "year-mixed-02",
      "text": "Prepare the larger plan before {until}; keep the later months less crowded."
    },
    {
      "id": "year-mixed-03",
      "text": "Check what is still useful from {from}, rather than adding another project."
    },
    {
      "id": "year-mixed-04",
      "text": "Allow time to review your choices after {from}."
    },
    {
      "id": "year-mixed-05",
      "text": "Give the first plan a stopping point before making the next one."
    }
  ],
  "quiet": [
    {
      "id": "year-quiet-01",
      "text": "Choose one useful routine and keep checking whether it suits your week."
    },
    {
      "id": "year-quiet-02",
      "text": "Make this a year of manageable tasks, with a clear finish for each."
    },
    {
      "id": "year-quiet-03",
      "text": "Keep a record of the work you do; review it every few months."
    },
    {
      "id": "year-quiet-04",
      "text": "Use the ordinary weeks to practise one skill you want to keep."
    },
    {
      "id": "year-quiet-05",
      "text": "Protect time for rest alongside the plans already on your calendar."
    }
  ]
}
