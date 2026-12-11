/** Mirror of App\Domain\Gpf\FiscalYear. fyStart (2025 = 2025-2026) is the one canonical key. */
export const MONTH_ORDER = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3] as const;
export const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const fyStartOf = (year: number, month: number): number => (month >= 4 ? year : year - 1);
export const fyLabel = (fy: number): string => `${fy}-${fy + 1}`;
export const calendarYear = (fy: number, month: number): number => (month >= 4 ? fy : fy + 1);
export const monthPosition = (month: number): number => (month + 8) % 12; // Apr=0 … Mar=11

export function fyMonths(fy: number) {
  return MONTH_ORDER.map((m) => ({ year: calendarYear(fy, m), month: m, name: MONTH_NAMES[m] }));
}

export const currentFy = (d = new Date()): number => fyStartOf(d.getFullYear(), d.getMonth() + 1);
