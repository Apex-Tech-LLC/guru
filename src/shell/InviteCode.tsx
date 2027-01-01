import CopyCard from './CopyCard'

/** The invite code with "Copy": GURU on the home screen may ask for it once. */
export default function InviteCode({ code }: { code: string }) {
  return <CopyCard lead="Your invite code" shown={code} copy={code} />
}
