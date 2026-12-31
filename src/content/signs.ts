import type { SignName } from '../engine/astro'
export interface SignCopy { sunLine: string; moonLine: string; risingLine: string; drives: string; settles: string; meets: string }

export const SIGN: Record<SignName, SignCopy> = {
  "Aries": {
    "sunLine": "You start quickly. Check who needs notice.",
    "moonLine": "Moving can help you settle. Take the short route.",
    "risingLine": "Your direct answers can sound final. Say when an idea is still a trial.",
    "drives": "A clear first step helps you start. Write yours down.",
    "settles": "Allow yourself a pause before starting again.",
    "meets": "Let the other person finish their introduction."
  },
  "Taurus": {
    "sunLine": "You continue until a task is finished. Check they still need doing.",
    "moonLine": "Familiar things can settle you. Keep one within reach.",
    "risingLine": "Your pauses can be long. Tell someone when you need time.",
    "drives": "Proof helps you choose. Ask to see the working version.",
    "settles": "Make a small corner comfortable before sorting the rest.",
    "meets": "Say how much time you need before agreeing to the task."
  },
  "Gemini": {
    "sunLine": "You think by talking. Write down the decision at the end.",
    "moonLine": "A change of task can help you settle. Finish one small piece first.",
    "risingLine": "Your ideas can sound like plans. Say when you are still thinking.",
    "drives": "Questions keep you interested. Pick one to investigate.",
    "settles": "Tell someone what is on your mind without opening another topic.",
    "meets": "Pause after asking for someone else's view."
  },
  "Cancer": {
    "sunLine": "You notice who needs help. Ask before taking over.",
    "moonLine": "A familiar meal can settle you. Keep its ingredients handy.",
    "risingLine": "Your introductions can be cautious. Offer a small welcome.",
    "drives": "Looking after people matters to you. Include your own break.",
    "settles": "Write where you stopped before leaving the task.",
    "meets": "Say what you need rather than hoping someone notices."
  },
  "Leo": {
    "sunLine": "You like to make things your own way. Show a finished part.",
    "moonLine": "Being noticed can settle you. Tell someone what you worked on.",
    "risingLine": "Your introductions can sound confident. Ask for help when you need it.",
    "drives": "A chance to make something yours gets you started.",
    "settles": "Accept a compliment without adding what went wrong.",
    "meets": "Allow time for the quieter person to introduce themselves."
  },
  "Virgo": {
    "sunLine": "You spot what needs fixing. Ask which detail matters most.",
    "moonLine": "Order can help you rest. Clear one small surface.",
    "risingLine": "Your advice can sound like criticism. Ask before editing.",
    "drives": "A task with a clear finish suits you. Define the finish first.",
    "settles": "Stop checking when you reach the limit you set.",
    "meets": "Mention what works before listing the repairs."
  },
  "Libra": {
    "sunLine": "You weigh both sides. Give yourself a time to decide.",
    "moonLine": "An unfinished disagreement can linger. Arrange a time to return to it.",
    "risingLine": "Your polite reply can sound like agreement. Say where you differ.",
    "drives": "Fairness matters to you. Ask who has not had a turn.",
    "settles": "Choose one thing without asking everyone you know.",
    "meets": "State your own preference before offering the alternatives."
  },
  "Scorpio": {
    "sunLine": "You question the first answer. Ask before deciding what someone meant.",
    "moonLine": "Privacy can help you settle. Ask for time without company.",
    "risingLine": "Your replies can take time. Say when you will answer.",
    "drives": "Trust matters to you. Make one promise small enough to keep.",
    "settles": "Put the unanswered question on paper before resting.",
    "meets": "Offer one detail rather than waiting to tell the whole story."
  },
  "Sagittarius": {
    "sunLine": "You see the bigger possibility. Add the first practical step.",
    "moonLine": "Choosing your own activity can help you rest. Leave an hour unplanned.",
    "risingLine": "Your first answer can sound blunt. Pause before speaking.",
    "drives": "A reason gets you moving. Name what this job is for.",
    "settles": "Check the small print before committing to the adventure.",
    "meets": "Ask a question before telling the long story."
  },
  "Capricorn": {
    "sunLine": "You take duties seriously. Check which ones are actually yours.",
    "moonLine": "A finished task can help you rest. Choose one you can finish soon.",
    "risingLine": "Your introduction can focus on tasks. Say how you are doing as well.",
    "drives": "Useful work matters to you. Ask how the result will be used.",
    "settles": "Set tomorrow's stopping time before adding another job.",
    "meets": "Tell someone when you are still learning."
  },
  "Aquarius": {
    "sunLine": "You question the usual method. Test the replacement on a small job.",
    "moonLine": "Thinking time can settle you. Keep some time without a screen.",
    "risingLine": "Your concentration can leave you quiet. Explain when you need thinking time.",
    "drives": "A different approach interests you. Write down what it would improve.",
    "settles": "Speak to someone outside the usual discussion.",
    "meets": "Check whether the other person wants an idea or an answer."
  },
  "Pisces": {
    "sunLine": "You listen before speaking. Name your own view as well.",
    "moonLine": "Quiet can help you settle. Find ten minutes without another voice.",
    "risingLine": "Your kind reply can sound like a yes. Make your answer clear.",
    "drives": "Making something matters to you. Keep a page for unfinished ideas.",
    "settles": "Finish the visit before you are too tired to leave.",
    "meets": "Ask what someone meant before deciding how to respond."
  }
}
