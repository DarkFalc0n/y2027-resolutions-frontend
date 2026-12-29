/**
 * SQLite's CURRENT_TIMESTAMP returns UTC as "YYYY-MM-DD HH:MM:SS" with no
 * timezone marker. Treat values in that format as UTC before formatting.
 */
export function formatDate(value?: string): string {
  if (!value) return ''

  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? `${value.replace(' ', 'T')}Z`
    : value

  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
