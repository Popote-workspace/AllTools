export type BusinessNameStyle = "professional" | "modern" | "creative" | "minimal";

const SUFFIXES: Record<BusinessNameStyle, ((first: string, second: string) => string)[]> = {
  professional: [
    (first) => `${first} Partners`,
    (first) => `${first} Group`,
    (first, second) => `${first} ${second} & Co.`,
    (first) => `${first} Ventures`,
    (first) => `${first} Advisory`,
    (first, second) => `${first} ${second} Services`,
  ],
  modern: [
    (first) => `Nova ${first}`,
    (first) => `${first} Labs`,
    (first) => `${first}Works`,
    (first, second) => `${first}${second}`,
    (first) => `${first} Studio`,
    (first) => `${first}ly`,
  ],
  creative: [
    (first) => `Bright ${first}`,
    (first, second) => `${first} & ${second}`,
    (first) => `${first} Collective`,
    (first) => `${first} Spark`,
    (first, second) => `${second} & ${first}`,
    (first) => `Good ${first}`,
  ],
  minimal: [
    (first) => first,
    (first) => `${first} Co.`,
    (first) => `${first} Studio`,
    (first, second) => `${first} ${second}`,
    (first) => `${first} Works`,
    (first, second) => `${first.slice(0, 1)}${second}`,
  ],
};

function cleanWords(value: string): string[] {
  return value
    .split(/[\s,;|]+/u)
    .map((word) => word.replace(/[^\p{L}\p{N}'-]/gu, "").slice(0, 32))
    .filter((word) => word.length > 0)
    .map((word) => word.slice(0, 1).toLocaleUpperCase() + word.slice(1));
}

export function generateBusinessNameIdeas(
  keywords: string,
  industry: string,
  style: BusinessNameStyle,
  generation = 0,
): string[] {
  const tokens = [...cleanWords(keywords), ...cleanWords(industry)];
  const unique = [...new Set(tokens)].slice(0, 8);
  if (unique.length === 0) return [];

  const first = unique[generation % unique.length] ?? unique[0] ?? "";
  const secondIndex = unique.length > 1 ? (generation + 1) % unique.length : generation % 6;
  const second = unique.length > 1 ? unique[secondIndex] ?? first : ["North", "Bright", "True", "Kind", "Open", "Clear"][secondIndex] ?? "North";
  const templates = SUFFIXES[style];
  const start = generation % templates.length;
  const suggestions = Array.from({ length: templates.length }, (_, index) => {
    const makeName = templates[(start + index) % templates.length];
    return makeName ? makeName(first, second).slice(0, 80) : "";
  });
  return [...new Set(suggestions)].filter(Boolean);
}

export type ShiftSlot = {
  id: string;
  employeeId: string;
  day: number;
  start: string;
  end: string;
};

function minutesOfDay(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

export function findOverlappingShifts(shifts: ShiftSlot[]): string[] {
  const overlapIds = new Set<string>();
  const weekMinutes = 7 * 24 * 60;

  for (let firstIndex = 0; firstIndex < shifts.length; firstIndex += 1) {
    const first = shifts[firstIndex];
    if (!first || first.day < 0 || first.day > 6) continue;
    const firstStartTime = minutesOfDay(first.start);
    const firstEndTime = minutesOfDay(first.end);
    if (firstStartTime === null || firstEndTime === null || firstStartTime === firstEndTime) continue;
    const firstStart = first.day * 1440 + firstStartTime;
    const firstEnd = first.day * 1440 + (firstEndTime <= firstStartTime ? firstEndTime + 1440 : firstEndTime);

    for (let secondIndex = firstIndex + 1; secondIndex < shifts.length; secondIndex += 1) {
      const second = shifts[secondIndex];
      if (!second || first.employeeId !== second.employeeId || second.day < 0 || second.day > 6) continue;
      const secondStartTime = minutesOfDay(second.start);
      const secondEndTime = minutesOfDay(second.end);
      if (secondStartTime === null || secondEndTime === null || secondStartTime === secondEndTime) continue;
      const secondStart = second.day * 1440 + secondStartTime;
      const secondEnd = second.day * 1440 + (secondEndTime <= secondStartTime ? secondEndTime + 1440 : secondEndTime);

      for (const shiftOffset of [-weekMinutes, 0, weekMinutes]) {
        const shiftedStart = secondStart + shiftOffset;
        const shiftedEnd = secondEnd + shiftOffset;
        if (firstStart < shiftedEnd && shiftedStart < firstEnd) {
          overlapIds.add(first.id);
          overlapIds.add(second.id);
          break;
        }
      }
    }
  }

  return [...overlapIds];
}