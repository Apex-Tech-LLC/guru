export type SlowBody = 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto'
export type CyclePoint = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Ascendant' | 'Midheaven'
export interface CycleCopy { title: string; text: string }

export const CYCLES: Record<SlowBody, Record<CyclePoint, { open: CycleCopy; test: CycleCopy }>> = {
  "Saturn": {
    "Sun": {
      "open": {
        "title": "Work you can finish properly",
        "text": "Choose one piece of work to finish properly, even if it takes longer."
      },
      "test": {
        "title": "A serious look at your direction",
        "text": "Check which duties still matter. Drop one that doesn't, and finish the rest properly."
      }
    },
    "Moon": {
      "open": {
        "title": "A manageable home routine",
        "text": "Set a regular time for the household jobs you keep doing."
      },
      "test": {
        "title": "Too many duties at home",
        "text": "List the duties at home. Ask someone to take one whole job, including the planning."
      }
    },
    "Mercury": {
      "open": {
        "title": "A plan worth keeping",
        "text": "Turn the rough notes into a plan another person could follow."
      },
      "test": {
        "title": "The paperwork needs time",
        "text": "Put the deadline on paper. Allow a second sitting to check the small print."
      }
    },
    "Venus": {
      "open": {
        "title": "Keeping what you use",
        "text": "Look at what you use every week before buying more of it."
      },
      "test": {
        "title": "What this really costs",
        "text": "Add up the cost of the arrangement, including your time, before renewing it."
      }
    },
    "Mars": {
      "open": {
        "title": "A pace you can keep",
        "text": "Give the demanding task a regular slot and a firm stopping time."
      },
      "test": {
        "title": "Effort needs a limit",
        "text": "Break the job into sessions your body can manage. Stop at the time you set."
      }
    },
    "Ascendant": {
      "open": {
        "title": "A quieter introduction",
        "text": "Build an introduction around what you actually do, with one example."
      },
      "test": {
        "title": "Help with the first meeting",
        "text": "Ask for the adjustment you need before the meeting begins."
      }
    },
    "Midheaven": {
      "open": {
        "title": "A record of good work",
        "text": "Save dated examples of your work. Use them when you ask about the next role."
      },
      "test": {
        "title": "A decision about your work",
        "text": "Ask which duties belong to the role and which need a separate agreement."
      }
    }
  },
  "Jupiter": {
    "Sun": {
      "open": {
        "title": "Time for your own idea",
        "text": "Show one person the idea you keep putting aside. Ask for a useful introduction."
      },
      "test": {
        "title": "Bigger than the hours available",
        "text": "Count the hours the new idea needs before promising a finished version."
      }
    },
    "Moon": {
      "open": {
        "title": "Time to enjoy your home",
        "text": "Make space for something you enjoy at home before adding another obligation."
      },
      "test": {
        "title": "An overfull household calendar",
        "text": "Put everyone's plans on one page. Leave a day with nothing added."
      }
    },
    "Mercury": {
      "open": {
        "title": "Something worth learning",
        "text": "Choose a subject and find one person who can help you understand the first page."
      },
      "test": {
        "title": "Too many tabs open",
        "text": "Finish one lesson before enrolling in another. Keep a list for later."
      }
    },
    "Venus": {
      "open": {
        "title": "An easier request",
        "text": "Name the help you need and make it easy for someone to say no."
      },
      "test": {
        "title": "A limit on what you offer",
        "text": "Set a limit before offering money or time. Tell the other person what it is."
      }
    },
    "Mars": {
      "open": {
        "title": "Trying a larger job",
        "text": "Try the harder version in a short session before committing to the whole job."
      },
      "test": {
        "title": "The job keeps growing",
        "text": "Write down where this job ends. Price any additions separately."
      }
    },
    "Ascendant": {
      "open": {
        "title": "More people to meet",
        "text": "Accept one introduction and prepare a simple sentence about what you do."
      },
      "test": {
        "title": "Too many invitations",
        "text": "Choose the visit you can make without losing the rest you need."
      }
    },
    "Midheaven": {
      "open": {
        "title": "More room at work",
        "text": "Ask for the bigger job while people are looking. Put the request in writing."
      },
      "test": {
        "title": "A bigger title needs details",
        "text": "Before accepting, get the pay, duties and hours written down."
      }
    }
  },
  "Uranus": {
    "Sun": {
      "open": {
        "title": "Trying a different role",
        "text": "Test a different way of doing your work on one small project first."
      },
      "test": {
        "title": "A role that needs changing",
        "text": "Write down which part of the role no longer fits before leaving the whole thing."
      }
    },
    "Moon": {
      "open": {
        "title": "A different home routine",
        "text": "Change one daily routine at home and see whether it makes the day easier."
      },
      "test": {
        "title": "Changes at home",
        "text": "Plans may change more than once. Decide the one routine you want to keep."
      }
    },
    "Mercury": {
      "open": {
        "title": "A new way to do the small jobs",
        "text": "Try the new tool on a copy of the file before changing the original."
      },
      "test": {
        "title": "Plans keep being rewritten",
        "text": "Keep the latest plan in one place, with its date at the top."
      }
    },
    "Venus": {
      "open": {
        "title": "A different kind of company",
        "text": "Spend time with someone you do not usually meet. Start with a short visit."
      },
      "test": {
        "title": "An arrangement needs updating",
        "text": "Say which part of the arrangement you want to change. Ask how it works for them."
      }
    },
    "Mars": {
      "open": {
        "title": "Another route through the job",
        "text": "Try a different method on the slowest step. Compare it with the old one."
      },
      "test": {
        "title": "The urge to quit halfway",
        "text": "Pause the task and leave a note about what still needs doing before switching."
      }
    },
    "Ascendant": {
      "open": {
        "title": "An introduction you can change",
        "text": "Try describing yourself without the old job title. See what you want to add."
      },
      "test": {
        "title": "Tired of the usual version",
        "text": "Change one thing about how you introduce yourself before making a larger change."
      }
    },
    "Midheaven": {
      "open": {
        "title": "A different working week",
        "text": "Ask to try the new schedule for a month, with a date to review it."
      },
      "test": {
        "title": "The work plan keeps moving",
        "text": "Keep a copy of each agreement. Confirm what still applies when the job changes."
      }
    }
  },
  "Neptune": {
    "Sun": {
      "open": {
        "title": "Work without an audience",
        "text": "Set aside time for a piece of work you do not need to publish."
      },
      "test": {
        "title": "Hard to name what you want",
        "text": "Write what an ordinary good day would contain. Start with the first hour."
      }
    },
    "Moon": {
      "open": {
        "title": "Quiet you can arrange",
        "text": "Give yourself a regular place to sit without a screen, even for ten minutes."
      },
      "test": {
        "title": "Feelings need a second look",
        "text": "Note how you feel after rest before deciding what the feeling means."
      }
    },
    "Mercury": {
      "open": {
        "title": "A page for unfinished ideas",
        "text": "Keep a notebook for your unfinished ideas. Check the facts later."
      },
      "test": {
        "title": "Read everything twice",
        "text": "Details slip. Get dates and amounts in writing and repeat them back."
      }
    },
    "Venus": {
      "open": {
        "title": "Making things for pleasure",
        "text": "Use materials you already have to make something you do not need to sell."
      },
      "test": {
        "title": "A lovely offer, missing details",
        "text": "Ask what is included and what it costs before agreeing to the offer."
      }
    },
    "Mars": {
      "open": {
        "title": "A gentler way to begin",
        "text": "Start the task with a short session. Notice which part is easiest to keep doing."
      },
      "test": {
        "title": "The effort is hard to measure",
        "text": "Record the time the job takes for a week before setting the next deadline."
      }
    },
    "Ascendant": {
      "open": {
        "title": "Less to explain at the door",
        "text": "Prepare one plain introduction. Let the rest of the conversation fill in the detail."
      },
      "test": {
        "title": "First impressions need checking",
        "text": "Ask what was meant before deciding how the introduction went."
      }
    },
    "Midheaven": {
      "open": {
        "title": "Trying another kind of work",
        "text": "Try the work you are curious about on a small scale beside the work you need."
      },
      "test": {
        "title": "The job description is unclear",
        "text": "Ask who decides whether the work is done and what they will check."
      }
    }
  },
  "Pluto": {
    "Sun": {
      "open": {
        "title": "Choosing where your name goes",
        "text": "Remove your name from a duty you no longer do. Explain who handles it now."
      },
      "test": {
        "title": "Who can approve the decision",
        "text": "Ask who can approve the decision before spending another week arguing for it."
      }
    },
    "Moon": {
      "open": {
        "title": "Old feelings, less hurry",
        "text": "Write the memory down without deciding what you should have done differently."
      },
      "test": {
        "title": "An old family job returns",
        "text": "Name what you can help with now. Leave the old promises out of the answer."
      }
    },
    "Mercury": {
      "open": {
        "title": "Getting to the useful question",
        "text": "Trace the recurring problem to one unanswered question. Ask it in writing."
      },
      "test": {
        "title": "A conversation that repeats",
        "text": "Write the point you still disagree on. Arrange one conversation about that point."
      }
    },
    "Venus": {
      "open": {
        "title": "Fewer, better things",
        "text": "End one expense or arrangement that drains you. Give the notice it needs."
      },
      "test": {
        "title": "A price that keeps changing",
        "text": "State what you can afford to give. Revisit any agreement that keeps costing more."
      }
    },
    "Mars": {
      "open": {
        "title": "Effort with a clear result",
        "text": "Choose a difficult job with a clear end. Keep a record of what gets finished."
      },
      "test": {
        "title": "A fight is taking over",
        "text": "Stop the conversation when it starts repeating. Write down what would settle the issue."
      }
    },
    "Ascendant": {
      "open": {
        "title": "Deciding what stays private",
        "text": "Choose what belongs in an introduction and what people can learn later."
      },
      "test": {
        "title": "Too much explained too soon",
        "text": "Keep one part of your story private until you know who you are speaking to."
      }
    },
    "Midheaven": {
      "open": {
        "title": "Taking charge of a smaller part",
        "text": "Choose a part of the work you can actually decide about. Agree its limits."
      },
      "test": {
        "title": "Confirming who decides",
        "text": "Get the reporting line and the approval process in writing before taking charge."
      }
    }
  }
}
