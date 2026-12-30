function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return false;
  const parsed = new Date(year, month - 1, day, 12);
  return (
    parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
  );
}

function validTime(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hour, minute] = value.split(":").map(Number);
  return hour !== undefined && minute !== undefined && hour < 24 && minute < 60;
}

export function validateClassTime(date: string, start: string, end: string): string | null {
  if (!validDate(date)) return "Choose a valid class date.";
  if (!validTime(start) || !validTime(end) || end <= start) {
    return "The end time must be after the start time.";
  }
  return null;
}

export function validateExamScore(score: string, maximum: string): string | null {
  if (!score.trim() || !maximum.trim()) return "Enter both marks and maximum marks.";
  const value = Number(score);
  const max = Number(maximum);
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0 || value < 0 || value > max) {
    return "Marks must be between zero and the positive maximum.";
  }
  return null;
}

export function classDay(date: string): string {
  if (!validDate(date)) return "";
  return new Date(date + "T12:00:00").toLocaleDateString(undefined, { weekday: "long" });
}
