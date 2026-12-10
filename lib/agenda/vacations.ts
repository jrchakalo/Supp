export type Vacation = {
  /** First day off (inclusive), ISO `YYYY-MM-DD`. */
  start: string;
  /** Last day off (inclusive), ISO `YYYY-MM-DD`. */
  end: string;
  label: string;
};

/**
 * Institutional breaks. They are not public holidays: no classes are scheduled,
 * the agenda shows the break name and the sync skips the whole range.
 */
export const VACATIONS: Vacation[] = [
  {
    start: '2026-12-20',
    end: '2027-01-17',
    label: 'Férias',
  },
];

export function vacationFor(iso: string): Vacation | undefined {
  return VACATIONS.find((vacation) => iso >= vacation.start && iso <= vacation.end);
}

export function isVacation(iso: string): boolean {
  return vacationFor(iso) !== undefined;
}
