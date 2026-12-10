export const slots = [
  { id: 1, start: "07:00", end: "09:30" },
  { id: 2, start: "09:40", end: "12:10" },
  { id: 3, start: "12:50", end: "15:20" },
  { id: 4, start: "15:30", end: "18:00" },
] as const;

export type Slot = (typeof slots)[number]["id"];
const dayInMilliseconds = 86_400_000;
const vietnamDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
});

export function todayInVietnam(now = new Date()) {
  return vietnamDate.format(now);
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function addDays(value: string, days: number) {
  return new Date(Date.parse(value) + days * dayInMilliseconds)
    .toISOString()
    .slice(0, 10);
}

export function weekStart(value: string) {
  const weekday = new Date(value).getUTCDay();
  return addDays(value, -((weekday + 6) % 7));
}

export function hasSlotStarted(date: string, slot: Slot, now = new Date()) {
  return (
    now.getTime() >= Date.parse(`${date}T${slots[slot - 1].start}:00+07:00`)
  );
}

export function validDueDate(date: string, dueDate: string) {
  return isIsoDate(dueDate) && dueDate >= date && dueDate <= addDays(date, 7);
}

export function calculatePenalty(
  loan: { price: number; quantity: number; dueDate: string },
  returned: { date: string; damaged: number; lost: number },
) {
  const lateDays = Math.max(
    0,
    (Date.parse(returned.date) - Date.parse(loan.dueDate)) / dayInMilliseconds,
  );
  const amount =
    lateDays * 5_000 * loan.quantity +
    Math.round((returned.damaged * loan.price) / 2) +
    returned.lost * loan.price;
  return { lateDays, amount };
}
