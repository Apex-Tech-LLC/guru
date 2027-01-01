/** What somebody can send to us when GURU fails. No names, dates or notes ever stand in it. Package A3 fills it. */
export function reportText(where: string, _error?: unknown): string {
  return `GURU ${__BUILD_ID__}. ${where}`
}

/** false: the browser does not allow copying, so the text has to stand there to be selected. */
export async function copyReport(where: string, error?: unknown): Promise<boolean> {
  try { await navigator.clipboard.writeText(reportText(where, error)); return true } catch { return false }
}
