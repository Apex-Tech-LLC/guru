import { MiniLeaf } from '../../parts'
import type { MorningPreview } from '../../services/thirtyDays'
export default function NotePreview({ preview, hour = true }: { preview: MorningPreview | null; hour?: boolean }) {
  return preview && <div className="g-bell"><MiniLeaf day={preview.day.key} number={preview.day.numeral} size="s" /><p><b>{preview.title}</b>{preview.body}</p>{hour && <span>{preview.time}</span>}</div>
}
