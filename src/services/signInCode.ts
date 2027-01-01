/** Pasted and autofilled email codes keep digits only. */
export function cleanCode(value: string): string { return value.replace(/\D/g, '').slice(0, 8) }
