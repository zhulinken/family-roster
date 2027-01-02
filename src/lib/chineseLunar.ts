type LunarDay = {
  date: string;
  gregorianYear: number;
  chineseYear: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
};

const lunarDaysByGregorianYear = new Map<number, LunarDay[]>();
let formatter: Intl.DateTimeFormat | null = null;

function getFormatter() {
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-u-ca-chinese', {
      calendar: 'chinese',
      day: 'numeric',
      month: 'numeric',
      timeZone: 'UTC',
      year: 'numeric',
    });
    if (formatter.resolvedOptions().calendar !== 'chinese') {
      throw new Error('Chinese lunar calendar conversion is not supported in this browser.');
    }
  }
  return formatter;
}

function getLunarDays(year: number) {
  const cached = lunarDaysByGregorianYear.get(year);
  if (cached) return cached;

  const calendar = getFormatter();
  const days: LunarDay[] = [];
  const dayCount = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;

  for (let offset = 0; offset < dayCount; offset += 1) {
    const date = new Date(Date.UTC(year, 0, 1 + offset));
    const parts: { type: string; value: string }[] = calendar.formatToParts(date);
    const monthValue = parts.find(part => part.type === 'month')?.value;
    const lunarDay = Number(parts.find(part => part.type === 'day')?.value);
    const lunarMonth = Number(monthValue?.match(/^\d+/)?.[0]);
    const chineseYear = Number(parts.find(part => part.type === 'relatedYear')?.value);
    if (!Number.isInteger(lunarMonth) || !Number.isInteger(lunarDay) || !Number.isInteger(chineseYear)) {
      throw new Error('Could not read the Chinese lunar date from the browser calendar.');
    }
    days.push({
      date: date.toISOString().slice(0, 10),
      gregorianYear: year,
      chineseYear,
      month: lunarMonth,
      day: lunarDay,
      isLeapMonth: monthValue?.toLowerCase().includes('bis') ?? false,
    });
  }

  lunarDaysByGregorianYear.set(year, days);
  return days;
}

export function getGregorianDatesForLunarBirthday(
  year: number,
  lunarMonth: number,
  lunarDay: number,
  isLeapMonth: boolean,
) {
  const days = [year - 1, year, year + 1].flatMap(getLunarDays);
  const chineseYears = new Set(days.map(day => day.chineseYear));
  const dates: string[] = [];

  for (const chineseYear of Array.from(chineseYears)) {
    const monthDays = days.filter(day => day.chineseYear === chineseYear && day.month === lunarMonth);
    const hasLeapMonth = monthDays.some(day => day.isLeapMonth);
    const shouldUseLeapMonth = isLeapMonth && hasLeapMonth;
    const occurrence = monthDays.filter(day => day.isLeapMonth === shouldUseLeapMonth);
    const exactDay = occurrence.find(day => day.day === lunarDay);
    const birthday = exactDay || (lunarDay === 30 ? occurrence.find(day => day.day === 29) : undefined);
    if (birthday?.gregorianYear === year) dates.push(birthday.date);
  }

  return dates;
}
