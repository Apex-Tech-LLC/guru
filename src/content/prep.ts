import type { Line } from './day'
export type Element = 'Fire' | 'Earth' | 'Air' | 'Water'
export interface LensPool { work: Line[]; personal: Line[] }

export const OPENERS_BY_ELEMENT: Record<Element, LensPool> = {
  "Earth": {
    "work": [
      {
        "id": "prep-opener-earth-work-01",
        "text": "“I have one decision I need from you today. Can I start there?”"
      },
      {
        "id": "prep-opener-earth-work-02",
        "text": "“I'll give you the short version first, then the numbers.”"
      },
      {
        "id": "prep-opener-earth-work-03",
        "text": "“Can we check what needs deciding before we begin?”"
      },
      {
        "id": "prep-opener-earth-work-04",
        "text": "“Can we look at the cost together before deciding?”"
      },
      {
        "id": "prep-opener-earth-work-05",
        "text": "“Before I go further, is this the result you need?”"
      },
      {
        "id": "prep-opener-earth-work-06",
        "text": "“Could we agree when to take the next step?”"
      }
    ],
    "personal": [
      {
        "id": "prep-opener-earth-personal-01",
        "text": "“Do you have ten minutes later? I want to ask you about something.”"
      },
      {
        "id": "prep-opener-earth-personal-02",
        "text": "“Can we talk for ten minutes, phones away?”"
      },
      {
        "id": "prep-opener-earth-personal-03",
        "text": "“I can help with one thing today. What would be useful?”"
      },
      {
        "id": "prep-opener-earth-personal-04",
        "text": "“There is no rush to answer, but I wanted to ask in person.”"
      },
      {
        "id": "prep-opener-earth-personal-05",
        "text": "“Let's check the dates before we make the rest of the plan.”"
      },
      {
        "id": "prep-opener-earth-personal-06",
        "text": "“Would you rather stay here or find somewhere quieter?”"
      }
    ]
  },
  "Fire": {
    "work": [
      {
        "id": "prep-opener-fire-work-01",
        "text": "“I want to try something, and I want your opinion first.”"
      },
      {
        "id": "prep-opener-fire-work-02",
        "text": "“Here is the result I am aiming for. Is it the right one?”"
      },
      {
        "id": "prep-opener-fire-work-03",
        "text": "“Can we try the smaller version before deciding?”"
      },
      {
        "id": "prep-opener-fire-work-04",
        "text": "“I would like a clear answer on the next step.”"
      },
      {
        "id": "prep-opener-fire-work-05",
        "text": "“Let's use the first ten minutes to settle who does what.”"
      },
      {
        "id": "prep-opener-fire-work-06",
        "text": "“We can start by choosing the part to do first.”"
      }
    ],
    "personal": [
      {
        "id": "prep-opener-fire-personal-01",
        "text": "“I'd like to do something with you this week. Are you free?”"
      },
      {
        "id": "prep-opener-fire-personal-02",
        "text": "“Can I ask you something directly?”"
      },
      {
        "id": "prep-opener-fire-personal-03",
        "text": "“There is something I want to understand before we make more plans.”"
      },
      {
        "id": "prep-opener-fire-personal-04",
        "text": "“Let's choose one thing to do and leave the rest open.”"
      },
      {
        "id": "prep-opener-fire-personal-05",
        "text": "“Would you like to come along, or keep today to yourself?”"
      },
      {
        "id": "prep-opener-fire-personal-06",
        "text": "“Tell me if this is too much for today. We can keep it short.”"
      }
    ]
  },
  "Air": {
    "work": [
      {
        "id": "prep-opener-air-work-01",
        "text": "“Tell me what is wrong with this plan. I would rather hear it now.”"
      },
      {
        "id": "prep-opener-air-work-02",
        "text": "“Could we compare the possible ways to do this?”"
      },
      {
        "id": "prep-opener-air-work-03",
        "text": "“Before we compare ideas, what are we deciding today?”"
      },
      {
        "id": "prep-opener-air-work-04",
        "text": "“Can we check the details before choosing a plan?”"
      },
      {
        "id": "prep-opener-air-work-05",
        "text": "“Could you give me an example of the result you mean?”"
      },
      {
        "id": "prep-opener-air-work-06",
        "text": "“Let's write down the decision before we move to the next point.”"
      }
    ],
    "personal": [
      {
        "id": "prep-opener-air-personal-01",
        "text": "“Can I ask how things have been for you?”"
      },
      {
        "id": "prep-opener-air-personal-02",
        "text": "“I have a different idea, and I'd like to hear what you think.”"
      },
      {
        "id": "prep-opener-air-personal-03",
        "text": "“What would make this plan easier for you?”"
      },
      {
        "id": "prep-opener-air-personal-04",
        "text": "“Can we begin with the question you want to discuss?”"
      },
      {
        "id": "prep-opener-air-personal-05",
        "text": "“Let's each say what we want before choosing.”"
      },
      {
        "id": "prep-opener-air-personal-06",
        "text": "“Tell me if you want me to listen or help work it out.”"
      }
    ]
  },
  "Water": {
    "work": [
      {
        "id": "prep-opener-water-work-01",
        "text": "“Before we start, how is this week going for you?”"
      },
      {
        "id": "prep-opener-water-work-02",
        "text": "“I want to check who this change affects before we agree to it.”"
      },
      {
        "id": "prep-opener-water-work-03",
        "text": "“Can we speak privately for a few minutes?”"
      },
      {
        "id": "prep-opener-water-work-04",
        "text": "“Can we agree on what I need to do before the next meeting?”"
      },
      {
        "id": "prep-opener-water-work-05",
        "text": "“I would like to discuss the difficult details privately. Is that possible?”"
      },
      {
        "id": "prep-opener-water-work-06",
        "text": "“We can pause if you need time to read this first.”"
      }
    ],
    "personal": [
      {
        "id": "prep-opener-water-personal-01",
        "text": "“How have things been since we last had time to talk?”"
      },
      {
        "id": "prep-opener-water-personal-02",
        "text": "“I'd like to hear the rest, if you feel like telling me.”"
      },
      {
        "id": "prep-opener-water-personal-03",
        "text": "“Can we find somewhere we do not have to speak over the noise?”"
      },
      {
        "id": "prep-opener-water-personal-04",
        "text": "“There is no need to explain everything. What would help today?”"
      },
      {
        "id": "prep-opener-water-personal-05",
        "text": "“I would like some time to talk without rushing. Would that suit you?”"
      },
      {
        "id": "prep-opener-water-personal-06",
        "text": "“You can say no, but I would like a little company.”"
      }
    ]
  }
}

export const PREP_DO: Record<Element, LensPool> = {
  "Earth": {
    "work": [
      {
        "id": "prep-do-earth-work-01",
        "text": "Bring one page with the number on top."
      },
      {
        "id": "prep-do-earth-work-02",
        "text": "Offer two dates for the next step."
      },
      {
        "id": "prep-do-earth-work-03",
        "text": "Check what the quoted price includes."
      },
      {
        "id": "prep-do-earth-work-04",
        "text": "Leave a written copy of the agreement."
      },
      {
        "id": "prep-do-earth-work-05",
        "text": "Name the person responsible for the handover."
      },
      {
        "id": "prep-do-earth-work-06",
        "text": "Allow time to read the final page."
      }
    ],
    "personal": [
      {
        "id": "prep-do-earth-personal-01",
        "text": "Choose a plan with a clear starting time."
      },
      {
        "id": "prep-do-earth-personal-02",
        "text": "Bring back the thing you borrowed."
      },
      {
        "id": "prep-do-earth-personal-03",
        "text": "Check the opening hours before suggesting a place."
      },
      {
        "id": "prep-do-earth-personal-04",
        "text": "Keep the practical promise you made last time."
      },
      {
        "id": "prep-do-earth-personal-05",
        "text": "Offer help with one specific errand."
      },
      {
        "id": "prep-do-earth-personal-06",
        "text": "Allow time for an unhurried answer."
      }
    ]
  },
  "Fire": {
    "work": [
      {
        "id": "prep-do-fire-work-01",
        "text": "Lead with the outcome you need today."
      },
      {
        "id": "prep-do-fire-work-02",
        "text": "Keep the first proposal short."
      },
      {
        "id": "prep-do-fire-work-03",
        "text": "Show a working example before the explanation."
      },
      {
        "id": "prep-do-fire-work-04",
        "text": "Ask for the next decision while you are together."
      },
      {
        "id": "prep-do-fire-work-05",
        "text": "Agree who starts the first task."
      },
      {
        "id": "prep-do-fire-work-06",
        "text": "Stop once someone has agreed to do the task."
      }
    ],
    "personal": [
      {
        "id": "prep-do-fire-personal-01",
        "text": "Say what you want without a long introduction."
      },
      {
        "id": "prep-do-fire-personal-02",
        "text": "Suggest something you can do together today."
      },
      {
        "id": "prep-do-fire-personal-03",
        "text": "Listen to the full answer before changing the plan."
      },
      {
        "id": "prep-do-fire-personal-04",
        "text": "Accept a no without an argument."
      },
      {
        "id": "prep-do-fire-personal-05",
        "text": "Ask before turning the visit into a project."
      },
      {
        "id": "prep-do-fire-personal-06",
        "text": "Take a pause if either voice gets louder."
      }
    ]
  },
  "Air": {
    "work": [
      {
        "id": "prep-do-air-work-01",
        "text": "Give two options with a reason for each."
      },
      {
        "id": "prep-do-air-work-02",
        "text": "Write the decision where both can see it."
      },
      {
        "id": "prep-do-air-work-03",
        "text": "Ask which assumption needs checking first."
      },
      {
        "id": "prep-do-air-work-04",
        "text": "Return to the agenda after the new idea."
      },
      {
        "id": "prep-do-air-work-05",
        "text": "Let the other person finish the example."
      },
      {
        "id": "prep-do-air-work-06",
        "text": "Send a short account of the agreed next step."
      }
    ],
    "personal": [
      {
        "id": "prep-do-air-personal-01",
        "text": "Ask about the detail they last mentioned."
      },
      {
        "id": "prep-do-air-personal-02",
        "text": "Share one thought rather than several links."
      },
      {
        "id": "prep-do-air-personal-03",
        "text": "Stay with the answer before telling your story."
      },
      {
        "id": "prep-do-air-personal-04",
        "text": "Check what you both mean by later."
      },
      {
        "id": "prep-do-air-personal-05",
        "text": "Put a date beside the plan you choose."
      },
      {
        "id": "prep-do-air-personal-06",
        "text": "Leave a little time to change your mind."
      }
    ]
  },
  "Water": {
    "work": [
      {
        "id": "prep-do-water-work-01",
        "text": "Check how the change affects the next shift."
      },
      {
        "id": "prep-do-water-work-02",
        "text": "Speak privately about the difficult part."
      },
      {
        "id": "prep-do-water-work-03",
        "text": "Ask what support the deadline requires."
      },
      {
        "id": "prep-do-water-work-04",
        "text": "Use a concrete example for the feedback."
      },
      {
        "id": "prep-do-water-work-05",
        "text": "Leave a pause after the bad news."
      },
      {
        "id": "prep-do-water-work-06",
        "text": "Confirm the practical next step in writing."
      }
    ],
    "personal": [
      {
        "id": "prep-do-water-personal-01",
        "text": "Find somewhere you can hear each other."
      },
      {
        "id": "prep-do-water-personal-02",
        "text": "Ask if they want advice before offering it."
      },
      {
        "id": "prep-do-water-personal-03",
        "text": "Say when you need a pause in the conversation."
      },
      {
        "id": "prep-do-water-personal-04",
        "text": "Keep private news between the people involved."
      },
      {
        "id": "prep-do-water-personal-05",
        "text": "Offer help with one practical task as well as company."
      },
      {
        "id": "prep-do-water-personal-06",
        "text": "Let the other person choose when to leave."
      }
    ]
  }
}

export const PREP_SKIP: Record<Element, LensPool> = {
  "Earth": {
    "work": [
      {
        "id": "prep-skip-earth-work-01",
        "text": "The history of how you got here."
      },
      {
        "id": "prep-skip-earth-work-02",
        "text": "Figures without the units beside them."
      },
      {
        "id": "prep-skip-earth-work-03",
        "text": "A deadline nobody has checked."
      },
      {
        "id": "prep-skip-earth-work-04",
        "text": "Adding a new cost after the agreement."
      },
      {
        "id": "prep-skip-earth-work-05",
        "text": "Rushing the last page of the contract."
      },
      {
        "id": "prep-skip-earth-work-06",
        "text": "Promises made on another team's behalf."
      }
    ],
    "personal": [
      {
        "id": "prep-skip-earth-personal-01",
        "text": "Changing the meeting place at the last minute."
      },
      {
        "id": "prep-skip-earth-personal-02",
        "text": "A complicated plan for a short visit."
      },
      {
        "id": "prep-skip-earth-personal-03",
        "text": "Buying a gift instead of returning the borrowed item."
      },
      {
        "id": "prep-skip-earth-personal-04",
        "text": "Rushing someone through their first answer."
      },
      {
        "id": "prep-skip-earth-personal-05",
        "text": "An errand disguised as an invitation."
      },
      {
        "id": "prep-skip-earth-personal-06",
        "text": "Assuming the usual time still works."
      }
    ]
  },
  "Fire": {
    "work": [
      {
        "id": "prep-skip-fire-work-01",
        "text": "A long explanation before the actual request."
      },
      {
        "id": "prep-skip-fire-work-02",
        "text": "Competing for the last word."
      },
      {
        "id": "prep-skip-fire-work-03",
        "text": "Starting before anyone has agreed the goal."
      },
      {
        "id": "prep-skip-fire-work-04",
        "text": "Interruptions while the other person gives evidence."
      },
      {
        "id": "prep-skip-fire-work-05",
        "text": "A second proposal before the first is settled."
      },
      {
        "id": "prep-skip-fire-work-06",
        "text": "Turning a small objection into a contest."
      }
    ],
    "personal": [
      {
        "id": "prep-skip-fire-personal-01",
        "text": "A challenge when you meant an invitation."
      },
      {
        "id": "prep-skip-fire-personal-02",
        "text": "Saying yes for both of you."
      },
      {
        "id": "prep-skip-fire-personal-03",
        "text": "Another plan before hearing their preference."
      },
      {
        "id": "prep-skip-fire-personal-04",
        "text": "Teasing about the part they find difficult."
      },
      {
        "id": "prep-skip-fire-personal-05",
        "text": "Keeping an argument going after a pause is asked for."
      },
      {
        "id": "prep-skip-fire-personal-06",
        "text": "Rushing the goodbye to prove a point."
      }
    ]
  },
  "Air": {
    "work": [
      {
        "id": "prep-skip-air-work-01",
        "text": "Opening five topics in the first minute."
      },
      {
        "id": "prep-skip-air-work-02",
        "text": "A new idea after the decision is signed off."
      },
      {
        "id": "prep-skip-air-work-03",
        "text": "Talking over the person checking the figures."
      },
      {
        "id": "prep-skip-air-work-04",
        "text": "Leaving without naming the next action."
      },
      {
        "id": "prep-skip-air-work-05",
        "text": "Examples with no connection to the actual task."
      },
      {
        "id": "prep-skip-air-work-06",
        "text": "Another message to explain the previous message."
      }
    ],
    "personal": [
      {
        "id": "prep-skip-air-personal-01",
        "text": "Checking the phone while someone answers."
      },
      {
        "id": "prep-skip-air-personal-02",
        "text": "Debating the wording instead of hearing the request."
      },
      {
        "id": "prep-skip-air-personal-03",
        "text": "Three stories before they finish one."
      },
      {
        "id": "prep-skip-air-personal-04",
        "text": "Making every quiet moment into a question."
      },
      {
        "id": "prep-skip-air-personal-05",
        "text": "Assuming a long conversation settled the date."
      },
      {
        "id": "prep-skip-air-personal-06",
        "text": "Sending more links when they asked for a call."
      }
    ]
  },
  "Water": {
    "work": [
      {
        "id": "prep-skip-water-work-01",
        "text": "Feedback delivered in front of the whole team."
      },
      {
        "id": "prep-skip-water-work-02",
        "text": "Guessing how the change feels to someone else."
      },
      {
        "id": "prep-skip-water-work-03",
        "text": "Softening the news until the facts disappear."
      },
      {
        "id": "prep-skip-water-work-04",
        "text": "Taking silence as approval of the plan."
      },
      {
        "id": "prep-skip-water-work-05",
        "text": "Personal details in the shared meeting notes."
      },
      {
        "id": "prep-skip-water-work-06",
        "text": "Offering help you cannot actually provide."
      }
    ],
    "personal": [
      {
        "id": "prep-skip-water-personal-01",
        "text": "A difficult conversation with an audience."
      },
      {
        "id": "prep-skip-water-personal-02",
        "text": "Guessing a feeling instead of asking."
      },
      {
        "id": "prep-skip-water-personal-03",
        "text": "Taking another person's quiet as a verdict on you."
      },
      {
        "id": "prep-skip-water-personal-04",
        "text": "An apology followed by the same demand."
      },
      {
        "id": "prep-skip-water-personal-05",
        "text": "Private news repeated for a better story."
      },
      {
        "id": "prep-skip-water-personal-06",
        "text": "Staying longer because saying goodbye feels awkward."
      }
    ]
  }
}

export const TIMING: Record<'best' | 'good' | 'even' | 'careful', LensPool> = {
  "best": {
    "work": [
      {
        "id": "timing-best-work-01",
        "text": "One of your best hours today. Ask for what you want."
      },
      {
        "id": "timing-best-work-02",
        "text": "Use this hour for the decision that matters most."
      },
      {
        "id": "timing-best-work-03",
        "text": "This is a useful time to present the larger proposal."
      },
      {
        "id": "timing-best-work-04",
        "text": "Start with your main request in the first part of the meeting."
      },
      {
        "id": "timing-best-work-05",
        "text": "Make the practical request before discussing the details."
      }
    ],
    "personal": [
      {
        "id": "timing-best-personal-01",
        "text": "One of your better hours today. Say what you would like to do."
      },
      {
        "id": "timing-best-personal-02",
        "text": "Use the time to ask the question you have been delaying."
      },
      {
        "id": "timing-best-personal-03",
        "text": "This is a useful hour for a direct conversation."
      },
      {
        "id": "timing-best-personal-04",
        "text": "Begin with what you hope to agree together."
      },
      {
        "id": "timing-best-personal-05",
        "text": "Give the important question enough time for an answer."
      }
    ]
  },
  "good": {
    "work": [
      {
        "id": "timing-good-work-01",
        "text": "A good hour for this. Make the request early."
      },
      {
        "id": "timing-good-work-02",
        "text": "Use the first few minutes to name the result you need."
      },
      {
        "id": "timing-good-work-03",
        "text": "Start with one clear proposal and let the other person answer."
      },
      {
        "id": "timing-good-work-04",
        "text": "Bring the example that makes your request specific."
      },
      {
        "id": "timing-good-work-05",
        "text": "Leave time to agree who does the next step."
      }
    ],
    "personal": [
      {
        "id": "timing-good-personal-01",
        "text": "A good hour for a conversation. Ask your main question early."
      },
      {
        "id": "timing-good-personal-02",
        "text": "Choose a simple plan to discuss together."
      },
      {
        "id": "timing-good-personal-03",
        "text": "Say what you would like before offering all the alternatives."
      },
      {
        "id": "timing-good-personal-04",
        "text": "Keep time for the other person to explain their view."
      },
      {
        "id": "timing-good-personal-05",
        "text": "Ask the practical question while you are together."
      }
    ]
  },
  "even": {
    "work": [
      {
        "id": "timing-even-work-01",
        "text": "An ordinary hour. Go in with one decision."
      },
      {
        "id": "timing-even-work-02",
        "text": "Keep to the agenda and write down what is agreed."
      },
      {
        "id": "timing-even-work-03",
        "text": "Bring the information needed for the next practical step."
      },
      {
        "id": "timing-even-work-04",
        "text": "Use the meeting to confirm the plan already discussed."
      },
      {
        "id": "timing-even-work-05",
        "text": "Ask for clarification before adding another topic."
      }
    ],
    "personal": [
      {
        "id": "timing-even-personal-01",
        "text": "An ordinary hour. Keep the plan simple."
      },
      {
        "id": "timing-even-personal-02",
        "text": "Use the time for a conversation without a large decision."
      },
      {
        "id": "timing-even-personal-03",
        "text": "Ask about one thing and listen to the answer."
      },
      {
        "id": "timing-even-personal-04",
        "text": "Choose something easy to arrange together."
      },
      {
        "id": "timing-even-personal-05",
        "text": "Leave with a clear time to speak again if needed."
      }
    ]
  },
  "careful": {
    "work": [
      {
        "id": "timing-careful-work-01",
        "text": "A careful hour. Agree the next step; leave the final answer for another day."
      },
      {
        "id": "timing-careful-work-02",
        "text": "Keep the discussion to facts you have checked."
      },
      {
        "id": "timing-careful-work-03",
        "text": "Write down the request and allow time for a later answer."
      },
      {
        "id": "timing-careful-work-04",
        "text": "Use the meeting to check details before committing."
      },
      {
        "id": "timing-careful-work-05",
        "text": "Ask which decisions can wait until the information is complete."
      }
    ],
    "personal": [
      {
        "id": "timing-careful-personal-01",
        "text": "A careful hour. Keep the conversation short and leave time to think."
      },
      {
        "id": "timing-careful-personal-02",
        "text": "Stay with one topic rather than settling everything at once."
      },
      {
        "id": "timing-careful-personal-03",
        "text": "Pause before answering the difficult question."
      },
      {
        "id": "timing-careful-personal-04",
        "text": "Use the time to listen without promising a final decision."
      },
      {
        "id": "timing-careful-personal-05",
        "text": "Agree when to continue if either of you needs a break."
      }
    ]
  }
}

export const MESSAGES: Record<'reach-out' | 'birthday', LensPool> = {
  "reach-out": {
    "work": [
      {
        "id": "message-reach-out-work-01",
        "text": "Hi {name}, is there anything still waiting on me from our last conversation?"
      },
      {
        "id": "message-reach-out-work-02",
        "text": "I've been meaning to check in, {name}. How is the work going?"
      },
      {
        "id": "message-reach-out-work-03",
        "text": "Hello {name}, would a short call next week be useful?"
      },
      {
        "id": "message-reach-out-work-04",
        "text": "Would it be useful to discuss the next step, {name}?"
      },
      {
        "id": "message-reach-out-work-05",
        "text": "Would a short conversation this week be useful, {name}?"
      },
      {
        "id": "message-reach-out-work-06",
        "text": "Could we check the current plan, {name}? A short message is fine."
      }
    ],
    "personal": [
      {
        "id": "message-reach-out-personal-01",
        "text": "Hi {name}, I was thinking of you. How have you been?"
      },
      {
        "id": "message-reach-out-personal-02",
        "text": "Would you like to talk sometime this week, {name}?"
      },
      {
        "id": "message-reach-out-personal-03",
        "text": "Hello {name}, no need for a long reply. I just wanted to say hello."
      },
      {
        "id": "message-reach-out-personal-04",
        "text": "Would you like a short call sometime this week, {name}?"
      },
      {
        "id": "message-reach-out-personal-05",
        "text": "I would like to hear how you are doing, {name}. Is there a good time to call?"
      },
      {
        "id": "message-reach-out-personal-06",
        "text": "There is no hurry to answer, {name}. How are things with you?"
      }
    ]
  },
  "birthday": {
    "work": [
      {
        "id": "message-birthday-work-01",
        "text": "Happy birthday, {name}. I hope you get some time to yourself today."
      },
      {
        "id": "message-birthday-work-02",
        "text": "Wishing you a good birthday, {name}, with fewer work messages."
      },
      {
        "id": "message-birthday-work-03",
        "text": "Have a good birthday, {name}. It is a pleasure working with you."
      },
      {
        "id": "message-birthday-work-04",
        "text": "All the best for your birthday, {name}. Enjoy the part of the day that is yours."
      },
      {
        "id": "message-birthday-work-05",
        "text": "A birthday hello, {name}. I hope there is something nice in your day."
      }
    ],
    "personal": [
      {
        "id": "message-birthday-personal-01",
        "text": "Happy birthday, {name}. I am glad I know you."
      },
      {
        "id": "message-birthday-personal-02",
        "text": "Wishing you a birthday that feels like your own, {name}."
      },
      {
        "id": "message-birthday-personal-03",
        "text": "Have a lovely birthday, {name}. I would like to hear how you spend it."
      },
      {
        "id": "message-birthday-personal-04",
        "text": "A little birthday message, {name}. I hope you get to do something you enjoy."
      },
      {
        "id": "message-birthday-personal-05",
        "text": "Thinking of you on your birthday, {name}. No need to spend it answering messages."
      }
    ]
  }
}
