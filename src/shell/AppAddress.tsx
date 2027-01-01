import CopyCard from './CopyCard'
import { outLinks } from './outLinks'

/** The address of GURU, for the person who is stuck inside another app: "Copy" takes the whole link, with the invite when there is one. */
export default function AppAddress({ there, code }: { there: 'Safari' | 'your browser'; code: string | null }) {
  const links = outLinks(code)
  return <CopyCard lead={`Or open this link in ${there}`} shown={links.shown} copy={links.copy} />
}
