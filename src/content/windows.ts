import type { Line } from './day'
export type Ruler = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn'

export const GOOD_FOR: Record<Ruler, { work: string[]; evening: string[]; home: string[] }> = {
  "Sun": {
    "work": [
      "requests and first meetings",
      "showing your finished work",
      "introducing yourself to a team"
    ],
    "evening": [
      "sharing something you made",
      "practising a short introduction",
      "preparing a personal request"
    ],
    "home": [
      "making time for your own plans",
      "finishing a personal project",
      "choosing something to make"
    ]
  },
  "Moon": {
    "work": [
      "one-to-ones and easy talks",
      "checking the shift arrangements",
      "discussing break cover"
    ],
    "evening": [
      "a talk at home or a call",
      "checking in with someone you miss",
      "planning tomorrow's meals"
    ],
    "home": [
      "cooking and a relaxed conversation",
      "making a quiet place to rest",
      "checking what the household needs"
    ]
  },
  "Mercury": {
    "work": [
      "writing, numbers and email",
      "checking dates and attachments",
      "explaining the next step"
    ],
    "evening": [
      "messages you owe people",
      "confirming tomorrow's appointment",
      "reading instructions without hurry"
    ],
    "home": [
      "errands and sorting papers",
      "comparing opening hours",
      "labelling things you need to find"
    ]
  },
  "Venus": {
    "work": [
      "prices and thank-you notes",
      "checking the cost of extra work",
      "giving credit for useful help"
    ],
    "evening": [
      "a meal with someone you miss",
      "returning something you borrowed",
      "choosing a small way to say thanks"
    ],
    "home": [
      "mending and making things nicer",
      "comparing repair and replacement",
      "using something you already own"
    ]
  },
  "Mars": {
    "work": [
      "the hard task you keep delaying",
      "stating a practical objection",
      "testing the difficult step"
    ],
    "evening": [
      "finishing an awkward chore",
      "making the call you keep avoiding",
      "preparing the tools for a repair"
    ],
    "home": [
      "clearing the thing in your way",
      "cleaning the pan left to soak",
      "starting a job in short sessions"
    ]
  },
  "Jupiter": {
    "work": [
      "bigger proposals and introductions",
      "asking about a training place",
      "reviewing a larger version"
    ],
    "evening": [
      "trying a class or planning a trip",
      "looking for a free local talk",
      "asking a friend about their skill"
    ],
    "home": [
      "learning something from a friend",
      "trying one unfamiliar recipe",
      "comparing course requirements"
    ]
  },
  "Saturn": {
    "work": [
      "deep work with the door shut",
      "checking a contract to the last page",
      "scheduling equipment maintenance"
    ],
    "evening": [
      "checking the week ahead",
      "reviewing a regular commitment",
      "setting tomorrow's stopping time"
    ],
    "home": [
      "repairs and clearing out",
      "sorting the papers in one pile",
      "cancelling an unused subscription"
    ]
  }
}

export const CAREFUL: Record<Ruler, Line[]> = {
  "Sun": [
    {
      "id": "careful-sun-01",
      "text": "Keep it to routine work.",
      "when": "work"
    },
    {
      "id": "careful-sun-02",
      "text": "Let the other person examine the example first.",
      "when": "any"
    },
    {
      "id": "careful-sun-03",
      "text": "Save your request for another hour.",
      "when": "any"
    },
    {
      "id": "careful-sun-04",
      "text": "Check the recipient before sharing the news.",
      "when": "any"
    },
    {
      "id": "careful-sun-05",
      "text": "Describe the work without a long introduction.",
      "when": "any"
    },
    {
      "id": "careful-sun-06",
      "text": "Ask for feedback before making the announcement.",
      "when": "any"
    }
  ],
  "Moon": [
    {
      "id": "careful-moon-01",
      "text": "Let the call go to voicemail."
    },
    {
      "id": "careful-moon-02",
      "text": "Eat before starting the difficult conversation."
    },
    {
      "id": "careful-moon-03",
      "text": "Find a quiet corner for your break."
    },
    {
      "id": "careful-moon-04",
      "text": "Ask for a shorter visit today."
    },
    {
      "id": "careful-moon-05",
      "text": "Keep the next conversation short."
    },
    {
      "id": "careful-moon-06",
      "text": "Allow a break before another visit."
    }
  ],
  "Mercury": [
    {
      "id": "careful-mercury-01",
      "text": "Draft it now, send it later."
    },
    {
      "id": "careful-mercury-02",
      "text": "Read the total back before agreeing."
    },
    {
      "id": "careful-mercury-03",
      "text": "Check that the attachment opens."
    },
    {
      "id": "careful-mercury-04",
      "text": "Write the new time beside the old one."
    },
    {
      "id": "careful-mercury-05",
      "text": "Confirm which version of the plan to use."
    },
    {
      "id": "careful-mercury-06",
      "text": "Copy the address directly from the message."
    }
  ],
  "Venus": [
    {
      "id": "careful-venus-01",
      "text": "Check the total before taking out your card."
    },
    {
      "id": "careful-venus-02",
      "text": "Keep the thank-you simple."
    },
    {
      "id": "careful-venus-03",
      "text": "Wait a day before changing the price."
    },
    {
      "id": "careful-venus-04",
      "text": "Compare the cost per use."
    },
    {
      "id": "careful-venus-05",
      "text": "Wait until you have compared the prices."
    },
    {
      "id": "careful-venus-06",
      "text": "Read what the advertised price leaves out."
    }
  ],
  "Mars": [
    {
      "id": "careful-mars-01",
      "text": "Take the walk first."
    },
    {
      "id": "careful-mars-02",
      "text": "Put the tools down before answering."
    },
    {
      "id": "careful-mars-03",
      "text": "Pause long enough to read the safety label."
    },
    {
      "id": "careful-mars-04",
      "text": "Lower your voice before making your point."
    },
    {
      "id": "careful-mars-05",
      "text": "Agree when to pause the discussion."
    },
    {
      "id": "careful-mars-06",
      "text": "Check the tool before putting more force on it."
    }
  ],
  "Jupiter": [
    {
      "id": "careful-jupiter-01",
      "text": "Offer the smaller version first."
    },
    {
      "id": "careful-jupiter-02",
      "text": "Look at the dates before adding another task."
    },
    {
      "id": "careful-jupiter-03",
      "text": "Check the fare includes the return."
    },
    {
      "id": "careful-jupiter-04",
      "text": "Ask what the extra cost covers."
    },
    {
      "id": "careful-jupiter-05",
      "text": "Keep the promise within the time available."
    },
    {
      "id": "careful-jupiter-06",
      "text": "Read the conditions of the free trial."
    }
  ],
  "Saturn": [
    {
      "id": "careful-saturn-01",
      "text": "Finish the page you are on."
    },
    {
      "id": "careful-saturn-02",
      "text": "Leave a note where the repair stops."
    },
    {
      "id": "careful-saturn-03",
      "text": "Move the least urgent job off the list."
    },
    {
      "id": "careful-saturn-04",
      "text": "Read the end date before renewing."
    },
    {
      "id": "careful-saturn-05",
      "text": "Confirm who is responsible for the next stage."
    },
    {
      "id": "careful-saturn-06",
      "text": "Keep the maintenance note with the equipment."
    }
  ]
}
