import type { Target } from './day'
import type { Ruler } from './windows'
export interface ReasonCopy { up: string; down: string }

export const WHY_DAY: Record<Target, ReasonCopy> = {
  "Sun": {
    "up": "A good day to explain your contribution",
    "down": "Keep the introduction short and specific"
  },
  "Moon": {
    "up": "Time for food, rest and a familiar routine",
    "down": "Leave a break between the things you need to do"
  },
  "Mercury": {
    "up": "A useful day for messages and checking numbers",
    "down": "Dates and details need another read"
  },
  "Venus": {
    "up": "A good day to discuss a price or give thanks",
    "down": "Check the cost before agreeing to it"
  },
  "Mars": {
    "up": "Time to start the task you have been avoiding",
    "down": "Pause before the next reply or difficult step"
  },
  "Jupiter": {
    "up": "A useful day to propose a larger version",
    "down": "Count the hours before promising more"
  },
  "Saturn": {
    "up": "A day for careful work and long commitments",
    "down": "Reduce the list to what you can finish"
  },
  "Ascendant": {
    "up": "A good day for a prepared introduction",
    "down": "Allow more time for arriving and settling in"
  },
  "Midheaven": {
    "up": "A useful day to review your completed work",
    "down": "Keep the work clear before announcing it"
  }
}

export const WHY_HOUR: Record<Ruler, ReasonCopy> = {
  "Sun": {
    "up": "Use this hour to present your finished work",
    "down": "Let a short example replace the long explanation"
  },
  "Moon": {
    "up": "Use the time for an unhurried conversation",
    "down": "Take a break before the next discussion"
  },
  "Mercury": {
    "up": "A useful hour for writing and checking details",
    "down": "Read the message again before answering"
  },
  "Venus": {
    "up": "Time for a practical request or a thank-you",
    "down": "Review the price before making an offer"
  },
  "Mars": {
    "up": "Use a short session for the demanding step",
    "down": "Check the method before adding more effort"
  },
  "Jupiter": {
    "up": "A good hour to discuss the larger proposal",
    "down": "Keep the offer within the hours you have"
  },
  "Saturn": {
    "up": "Time to concentrate on the job already started",
    "down": "Finish the current step before adding another"
  }
}
