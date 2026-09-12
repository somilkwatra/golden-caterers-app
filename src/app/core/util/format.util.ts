/** Formats a number as Indian Rupees with comma grouping, e.g. 15000 -> "₹15,000.00". */
export function formatInr(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `₹${safeAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

/** Converts an ISO (yyyy-MM-dd) date string into a readable "01 Aug 2026" format. */
export function formatDateReadable(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '';
  }
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) {
    return isoDate;
  }
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Formats an ISO start/end date pair as a readable single date ("01 Aug 2026") when they
 * match (or end is missing), or a range ("01 - 03 Aug 2026" / "30 Jul - 03 Aug 2026") otherwise.
 */
export function formatDateRange(startIso: string | null | undefined, endIso: string | null | undefined): string {
  if (!startIso) {
    return '';
  }
  if (!endIso || endIso === startIso) {
    return formatDateReadable(startIso);
  }
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) {
    return formatDateReadable(startIso);
  }
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const sameMonth = sy === ey && sm === em;
  const startPart = sameMonth
    ? start.toLocaleDateString('en-IN', { day: '2-digit' })
    : start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  const endPart = end.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  return `${startPart} - ${endPart}`;
}

/** Returns today's date as an ISO yyyy-MM-dd string, suitable for a native date input default. */
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Sanitizes a string for safe use inside a downloaded filename. */
export function sanitizeFilenamePart(value: string): string {
  return (value || 'untitled')
    .trim()
    .replace(/[\\/]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9\-_.]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'untitled';
}
