import type { SignName } from '../engine/astro'
import type { DayKind, Line } from './day'
export type Situation = 'ask' | 'bad-news' | 'quiet' | 'disagree' | 'thanks' | 'cares'
export type PairPoint = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Saturn' | 'Ascendant'
export interface Lenses { work: string; personal: string }

export const TRAITS: Record<Situation, Record<SignName, Lenses>> = {
  "ask": {
    "Capricorn": {
      "work": "Give {name} the number first and the reason second.",
      "personal": "Name the day you need the favour, and let {name} check."
    },
    "Pisces": {
      "work": "Bring one concrete example before asking {name} for a decision.",
      "personal": "Start with how you feel, then say the one thing you need."
    },
    "Aries": {
      "work": "Lead with the decision you need from {name}.",
      "personal": "Ask {name} directly, without making them guess the favour."
    },
    "Taurus": {
      "work": "Put the cost beside the request. Give {name} time to read it.",
      "personal": "Offer {name} a plan that does not need an answer tonight."
    },
    "Gemini": {
      "work": "Send {name} two options and say which you recommend.",
      "personal": "Talk the idea through with {name}, then settle the date."
    },
    "Cancer": {
      "work": "Explain who the change affects before asking {name} to approve it.",
      "personal": "Say what help would look like, rather than waiting for {name} to offer."
    },
    "Leo": {
      "work": "Show {name} the part already finished, then ask for the next step.",
      "personal": "Tell {name} why you wanted to ask them in particular."
    },
    "Virgo": {
      "work": "Check the figures before taking the request to {name}.",
      "personal": "Write the details down so {name} does not have to remember them."
    },
    "Libra": {
      "work": "Describe both options, with a decision date for {name}.",
      "personal": "Keep your preference clear while giving {name} time to choose."
    },
    "Scorpio": {
      "work": "Ask {name} in private and say who else will see the answer.",
      "personal": "Choose a quiet moment for the question you want to ask {name}."
    },
    "Sagittarius": {
      "work": "Begin with what the project is for, then give {name} the first step.",
      "personal": "Suggest something specific to do with {name}, with time to change the plan."
    },
    "Aquarius": {
      "work": "Invite {name} to question the method before you settle the plan.",
      "personal": "Leave space for {name} to suggest a different way to do it."
    }
  },
  "bad-news": {
    "Virgo": {
      "work": "In private, early, with one way to fix it.",
      "personal": "Tell {name} exactly what happened before working through the details."
    },
    "Aries": {
      "work": "Say what went wrong in the first sentence to {name}.",
      "personal": "Be direct with {name}; leave time for the first reaction."
    },
    "Taurus": {
      "work": "Explain what stays unchanged when you give {name} the update.",
      "personal": "Keep the rest of the plan simple while {name} takes this in."
    },
    "Gemini": {
      "work": "Separate the confirmed facts from the questions for {name}.",
      "personal": "Allow {name} to ask the same question a different way."
    },
    "Cancer": {
      "work": "Tell {name} who needs help and what is already being done.",
      "personal": "Choose a place where {name} can respond without an audience."
    },
    "Leo": {
      "work": "Speak to {name} before sharing the mistake with the wider team.",
      "personal": "Leave the teasing out when you tell {name} what happened."
    },
    "Libra": {
      "work": "Name the consequence before offering {name} the possible fixes.",
      "personal": "Say what is settled so {name} does not have to weigh every possibility."
    },
    "Scorpio": {
      "work": "Keep the account honest. Tell {name} what you do not yet know.",
      "personal": "Ask {name} who else can be told before passing the news on."
    },
    "Sagittarius": {
      "work": "Start with the setback and the revised destination for {name}.",
      "personal": "Skip the cheerful spin. Let {name} hear the actual news."
    },
    "Capricorn": {
      "work": "Bring {name} the revised date and the reason it moved.",
      "personal": "Make a practical offer to {name}, with a day you can do it."
    },
    "Aquarius": {
      "work": "Show {name} where the process failed, without assigning motives.",
      "personal": "Explain the change of plan to {name} without telling them how to feel."
    },
    "Pisces": {
      "work": "Use a plain sentence and pause before giving {name} more detail.",
      "personal": "Stay for a moment after telling {name}, if they want company."
    }
  },
  "quiet": {
    "Scorpio": {
      "work": "Leave it a day. Ask {name} when to return to the question.",
      "personal": "Give {name} privacy without deciding what the silence means."
    },
    "Aries": {
      "work": "Send {name} one clear question with a reply time.",
      "personal": "Suggest a short activity with {name} rather than insisting on a talk."
    },
    "Taurus": {
      "work": "Keep the request where {name} can find it; avoid another app.",
      "personal": "Let {name} know there is no need to answer during the visit."
    },
    "Gemini": {
      "work": "Offer {name} a short call if the message has had no reply.",
      "personal": "Share one small thing with {name}, without adding several questions."
    },
    "Cancer": {
      "work": "Check privately whether {name} needs anything to continue the work.",
      "personal": "Ask {name} whether they want company or a little quiet."
    },
    "Leo": {
      "work": "Invite {name}'s view on a specific piece of work.",
      "personal": "Notice something {name} made without demanding a conversation about it."
    },
    "Virgo": {
      "work": "Put the outstanding detail in writing for {name}.",
      "personal": "Try a practical offer that {name} can accept or decline easily."
    },
    "Libra": {
      "work": "Give {name} a clear choice and permission to say neither.",
      "personal": "Name your own view so {name} need not guess it from your silence."
    },
    "Sagittarius": {
      "work": "Ask {name} for the next step rather than a full explanation.",
      "personal": "Keep the invitation to {name} open, with a simple way to say no."
    },
    "Capricorn": {
      "work": "Confirm whether {name} still has the task before requesting an update.",
      "personal": "Offer help with one chore instead of asking {name} for an account of the day."
    },
    "Aquarius": {
      "work": "Allow {name} time to think, and agree when to check back.",
      "personal": "Send {name} something they would find interesting; leave the reply optional."
    },
    "Pisces": {
      "work": "Reduce the message to the one decision that needs {name}.",
      "personal": "Leave {name} a short note they can read when they feel ready."
    }
  },
  "disagree": {
    "Aries": {
      "work": "State the objection to {name} early, before debating the solution.",
      "personal": "Say it directly, then pause. Let {name} answer before adding more."
    },
    "Taurus": {
      "work": "Bring evidence for the change you want {name} to make.",
      "personal": "Offer {name} time to think rather than pushing for agreement tonight."
    },
    "Gemini": {
      "work": "Write the point you disagree on so {name} can stay with it.",
      "personal": "Keep discussing one topic with {name} until it is finished."
    },
    "Cancer": {
      "work": "Separate the proposed change from criticism of {name}'s team.",
      "personal": "Tell {name} which action hurt, without guessing why they did it."
    },
    "Leo": {
      "work": "Challenge the proposal privately before asking {name} to defend it publicly.",
      "personal": "Choose a private moment to disagree with {name}, away from friends."
    },
    "Virgo": {
      "work": "Check the detail that would settle the disagreement with {name}.",
      "personal": "Ask {name} which part they heard differently before repeating your point."
    },
    "Libra": {
      "work": "Name the decision date so {name} knows when the discussion ends.",
      "personal": "State your own preference instead of making {name} choose for both of you."
    },
    "Scorpio": {
      "work": "Describe what happened; ask {name} before attributing a motive.",
      "personal": "Keep what {name} told you privately out of the argument."
    },
    "Sagittarius": {
      "work": "Return {name} to the agreed goal when the discussion changes subject.",
      "personal": "Explain the practical effect on you when {name} calls it a small thing."
    },
    "Capricorn": {
      "work": "Compare the two plans against the same deadline with {name}.",
      "personal": "Give {name} a request they can act on, rather than asking them to change their personality."
    },
    "Aquarius": {
      "work": "Test the disputed method with {name} on a small example.",
      "personal": "Allow {name} to disagree without treating it as a rejection."
    },
    "Pisces": {
      "work": "Use a written example so {name} can see the exact difference.",
      "personal": "Lower the volume before asking {name} to keep talking."
    }
  },
  "thanks": {
    "Taurus": {
      "work": "Name the useful part of {name}'s work in the handover.",
      "personal": "Something small they can hold is better than a long message."
    },
    "Aries": {
      "work": "Tell {name} which quick decision saved the job time.",
      "personal": "Thank {name} while the thing they helped with is still in front of you."
    },
    "Gemini": {
      "work": "Send {name} a short note about the idea you used.",
      "personal": "Share the funny detail of what {name}'s suggestion led to."
    },
    "Cancer": {
      "work": "Mention the support {name} gave that was not publicly noticed.",
      "personal": "Notice the quiet errand {name} did without being asked."
    },
    "Leo": {
      "work": "Credit {name} by name where the finished work is seen.",
      "personal": "Say exactly what you enjoyed about the thing {name} made."
    },
    "Virgo": {
      "work": "Point out the error {name} caught and what it saved.",
      "personal": "Remember the small detail {name} took time to get right."
    },
    "Libra": {
      "work": "Acknowledge how {name} included both views in the discussion.",
      "personal": "Tell {name} what became easier after they helped with the conversation."
    },
    "Scorpio": {
      "work": "Keep the thanks private if {name}'s help was private.",
      "personal": "Write a quiet note to {name} about the promise they kept."
    },
    "Sagittarius": {
      "work": "Show {name} where their suggestion took the project.",
      "personal": "Ask {name} to join you when you try the place they recommended."
    },
    "Capricorn": {
      "work": "Record {name}'s contribution in the project notes.",
      "personal": "Make time to help {name} with something they keep putting off."
    },
    "Aquarius": {
      "work": "Explain which part of {name}'s unusual approach you kept.",
      "personal": "Pass on something {name} would find useful, with a personal note."
    },
    "Pisces": {
      "work": "Give {name} a specific example of how their help changed the work.",
      "personal": "Let {name} know you noticed how carefully they listened."
    }
  },
  "cares": {
    "Aquarius": {
      "work": "Being asked for an opinion before it is decided.",
      "personal": "An invitation that leaves {name} free to do it their own way."
    },
    "Aries": {
      "work": "Permission for {name} to begin once the goal is clear.",
      "personal": "Time for {name} to choose the next thing you do together."
    },
    "Taurus": {
      "work": "Time for {name} to check a change before it becomes the new rule.",
      "personal": "A plan that gives {name} notice before the usual routine changes."
    },
    "Gemini": {
      "work": "Time for questions before {name} has to decide.",
      "personal": "Someone who listens when {name} talks through an idea."
    },
    "Cancer": {
      "work": "Knowing who a decision affects. Ask {name} who has been missed.",
      "personal": "Having the small things {name} does for people noticed."
    },
    "Leo": {
      "work": "Credit that names what {name} actually contributed.",
      "personal": "Your attention when {name} shows you something they made."
    },
    "Virgo": {
      "work": "Enough detail for {name} to check the result properly.",
      "personal": "Help that makes an ordinary task easier for {name}."
    },
    "Libra": {
      "work": "A fair hearing for the view {name} has not yet voiced.",
      "personal": "Choices that include what {name} wants, as well as what suits you."
    },
    "Scorpio": {
      "work": "Keeping the information {name} shares within the agreed group.",
      "personal": "Knowing you will ask {name} before sharing their private news."
    },
    "Sagittarius": {
      "work": "Understanding what the task is for before {name} starts.",
      "personal": "Space to try something new without making {name} promise to keep doing it."
    },
    "Capricorn": {
      "work": "An agreement about what {name} is responsible for and when it is due.",
      "personal": "Promises to {name} that fit the time you actually have."
    },
    "Pisces": {
      "work": "A pause for {name} to say what has not been mentioned.",
      "personal": "Quiet company that does not require {name} to explain every feeling."
    }
  }
}

export const TODAY_WITH: Record<DayKind, { work: Line[]; personal: Line[] }> = {
  "strong": {
    "work": [
      {
        "id": "with-strong-work-01",
        "text": "Bring {name} the request you have been saving."
      },
      {
        "id": "with-strong-work-02",
        "text": "Ask {name} to look at the first working version."
      },
      {
        "id": "with-strong-work-03",
        "text": "Offer {name} two dates for the review."
      },
      {
        "id": "with-strong-work-04",
        "text": "Send {name} the proposal with the cost attached."
      },
      {
        "id": "with-strong-work-05",
        "text": "Show {name} one result you would like to develop further."
      },
      {
        "id": "with-strong-work-06",
        "text": "Book a short session to test the idea with {name}."
      },
      {
        "id": "with-strong-work-07",
        "text": "Request {name}'s opinion on the proposed method."
      },
      {
        "id": "with-strong-work-08",
        "text": "Prepare a short demonstration for {name}."
      },
      {
        "id": "with-strong-work-09",
        "text": "Check if {name} can introduce you to the right colleague."
      },
      {
        "id": "with-strong-work-10",
        "text": "Discuss the extra training with {name}."
      }
    ],
    "personal": [
      {
        "id": "with-strong-personal-01",
        "text": "Invite {name} to do the thing you keep discussing."
      },
      {
        "id": "with-strong-personal-02",
        "text": "Call {name} before filling the evening with errands."
      },
      {
        "id": "with-strong-personal-03",
        "text": "Suggest a place you and {name} can reach easily."
      },
      {
        "id": "with-strong-personal-04",
        "text": "Make a little time for {name} without a screen."
      },
      {
        "id": "with-strong-personal-05",
        "text": "Share something you made with {name}."
      },
      {
        "id": "with-strong-personal-06",
        "text": "Pick a day to return what you borrowed from {name}."
      },
      {
        "id": "with-strong-personal-07",
        "text": "Ask {name} if there is something they would enjoy doing together."
      },
      {
        "id": "with-strong-personal-08",
        "text": "Offer to show {name} the thing you have been practising."
      },
      {
        "id": "with-strong-personal-09",
        "text": "Choose a simple activity to suggest to {name}."
      },
      {
        "id": "with-strong-personal-10",
        "text": "Arrange a short visit with {name} if you both have time."
      }
    ]
  },
  "steady": {
    "work": [
      {
        "id": "with-steady-work-01",
        "text": "Give {name} the update before they have to ask."
      },
      {
        "id": "with-steady-work-02",
        "text": "Check the next deadline with {name}."
      },
      {
        "id": "with-steady-work-03",
        "text": "Finish the small task you owe {name}."
      },
      {
        "id": "with-steady-work-04",
        "text": "Keep your message to {name} to one decision."
      },
      {
        "id": "with-steady-work-05",
        "text": "Leave {name} a clear note about where you stopped."
      },
      {
        "id": "with-steady-work-06",
        "text": "Confirm who is doing the next step with {name}."
      },
      {
        "id": "with-steady-work-07",
        "text": "Send {name} the document before the review."
      },
      {
        "id": "with-steady-work-08",
        "text": "Ask for the detail you still need from {name}."
      },
      {
        "id": "with-steady-work-09",
        "text": "Summarise the agreed plan for {name}."
      },
      {
        "id": "with-steady-work-10",
        "text": "Copy the confirmed date into your message to {name}."
      }
    ],
    "personal": [
      {
        "id": "with-steady-personal-01",
        "text": "Ask {name} about the thing they last mentioned."
      },
      {
        "id": "with-steady-personal-02",
        "text": "Send {name} the photo you promised."
      },
      {
        "id": "with-steady-personal-03",
        "text": "Keep the plan with {name} simple today."
      },
      {
        "id": "with-steady-personal-04",
        "text": "Choose a time to talk with {name}."
      },
      {
        "id": "with-steady-personal-05",
        "text": "Return {name}'s call when you have time to listen."
      },
      {
        "id": "with-steady-personal-06",
        "text": "Tell {name} if you need to change the plan."
      },
      {
        "id": "with-steady-personal-07",
        "text": "Ask {name} when they have time for a call."
      },
      {
        "id": "with-steady-personal-08",
        "text": "Offer one practical favour to {name}."
      },
      {
        "id": "with-steady-personal-09",
        "text": "Leave {name} enough time to answer the invitation."
      },
      {
        "id": "with-steady-personal-10",
        "text": "Pick a familiar place to suggest to {name}."
      }
    ]
  },
  "slow": {
    "work": [
      {
        "id": "with-slow-work-01",
        "text": "Write {name} a short update. Save the new proposal."
      },
      {
        "id": "with-slow-work-02",
        "text": "Move the big discussion with {name} if it can wait."
      },
      {
        "id": "with-slow-work-03",
        "text": "Read {name}'s message once more before answering."
      },
      {
        "id": "with-slow-work-04",
        "text": "Keep the handover to {name} factual and brief."
      },
      {
        "id": "with-slow-work-05",
        "text": "Ask {name} which part needs doing today."
      },
      {
        "id": "with-slow-work-06",
        "text": "Leave the disputed point for a scheduled talk with {name}."
      },
      {
        "id": "with-slow-work-07",
        "text": "Confirm the part you can complete for {name} today."
      },
      {
        "id": "with-slow-work-08",
        "text": "Send only the checked figures to {name}."
      },
      {
        "id": "with-slow-work-09",
        "text": "Pause before answering a difficult question from {name}."
      },
      {
        "id": "with-slow-work-10",
        "text": "Allow time to reread the agreement with {name}."
      }
    ],
    "personal": [
      {
        "id": "with-slow-personal-01",
        "text": "Send {name} a short message. Save the long conversation for another day."
      },
      {
        "id": "with-slow-personal-02",
        "text": "Offer {name} a shorter visit if you need rest."
      },
      {
        "id": "with-slow-personal-03",
        "text": "Say you are tired before cancelling on {name}."
      },
      {
        "id": "with-slow-personal-04",
        "text": "Keep one easy plan with {name}, if you want company."
      },
      {
        "id": "with-slow-personal-05",
        "text": "Let {name} know when you will call back."
      },
      {
        "id": "with-slow-personal-06",
        "text": "Put the phone away after answering {name}."
      },
      {
        "id": "with-slow-personal-07",
        "text": "Ask {name} whether a short call would suit today."
      },
      {
        "id": "with-slow-personal-08",
        "text": "Choose a simple message to send {name}."
      },
      {
        "id": "with-slow-personal-09",
        "text": "Save the long explanation for a call with {name}."
      },
      {
        "id": "with-slow-personal-10",
        "text": "Leave time to rest before seeing {name}."
      }
    ]
  }
}

export const PAIR: Record<PairPoint, { easy: Lenses; hard: Lenses }> = {
  "Sun": {
    "easy": {
      "work": "You can continue each other's work. Agree whose name goes on which part.",
      "personal": "Ask how each of you wants to be introduced. Take turns choosing the next visit."
    },
    "hard": {
      "work": "Competing ideas can delay a decision. Give each person a separate turn.",
      "personal": "If both of you keep repeating your view, take turns choosing the plan."
    }
  },
  "Moon": {
    "easy": {
      "work": "A familiar routine can help you work together. Keep the handover consistent.",
      "personal": "Ordinary routines may suit you both. Choose one to share without filling the day."
    },
    "hard": {
      "work": "Different break patterns need a plan. Agree how to cover each other.",
      "personal": "One may want company when the other wants quiet. Ask rather than guessing."
    }
  },
  "Mercury": {
    "easy": {
      "work": "Ideas can move quickly between you. Write down the decision before moving on.",
      "personal": "Enjoy the conversation. Return to the question you started with."
    },
    "hard": {
      "work": "The same word may mean different things to you. Compare one concrete example.",
      "personal": "If the conversation keeps repeating, say what you heard before answering."
    }
  },
  "Venus": {
    "easy": {
      "work": "You may agree on what looks finished. Check the price before approving it.",
      "personal": "Shared tastes can make plans easy. Allow a different choice next time."
    },
    "hard": {
      "work": "Different ideas of a fair price need figures. Compare the actual costs.",
      "personal": "What feels generous to one may feel too much to the other. Ask about the gift."
    }
  },
  "Mars": {
    "easy": {
      "work": "You may get started quickly together. Divide the task before picking up tools.",
      "personal": "Doing something together may suit you. Choose a task you can both do comfortably, with time to stop."
    },
    "hard": {
      "work": "Pace can become the argument. Agree the deadline before starting the work.",
      "personal": "If one of you works faster, agree on a pause before either gets sore."
    }
  },
  "Saturn": {
    "easy": {
      "work": "You can help each other keep a plan. Review it when the job changes.",
      "personal": "Keeping small promises can build trust. Make the next one easy to keep."
    },
    "hard": {
      "work": "Duties can be shared unevenly. Write down the whole job and divide it again.",
      "personal": "If one person keeps making the plans, share the arranging as well as the outing."
    }
  },
  "Ascendant": {
    "easy": {
      "work": "Prepare the introductions together. Check what each person needs from the meeting.",
      "personal": "Enjoy the visit without filling the whole day. Ask before turning one visit into a regular plan."
    },
    "hard": {
      "work": "If the first meeting was awkward, try a specific task. Ask a direct question about the work.",
      "personal": "An awkward beginning need not settle the rest. Suggest a short second visit."
    }
  }
}
