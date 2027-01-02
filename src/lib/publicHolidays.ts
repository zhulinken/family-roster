const toYMD = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const easterSunday = (year: number) => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
};

const nthWeekdayOfMonth = (year: number, month: number, weekday: number, occurrence: number) => {
  const first = new Date(year, month, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + offset + (occurrence - 1) * 7);
};

export type CalendarHoliday = { name: string; icon: '🎉' | '🏮' | '🎂' };

type HolidayMap = Record<string, CalendarHoliday[]>;

const CHINESE_HOLIDAY_ICON = '🏮';
const chineseCalendarFormatter = new Intl.DateTimeFormat('en-u-ca-chinese-nu-latn', {
  month: 'numeric',
  day: 'numeric',
});

export function getQueenslandPublicHolidays(year: number): HolidayMap {
  const holidays: HolidayMap = {};
  const addHoliday = (date: Date, name: string) => {
    const key = toYMD(date);
    holidays[key] = [...(holidays[key] || []), { name, icon: '🎉' }];
  };
  const addFixedHoliday = (month: number, day: number, name: string, substitute = true) => {
    const date = new Date(year, month - 1, day);
    addHoliday(date, name);
    if (substitute && (date.getDay() === 0 || date.getDay() === 6)) {
      addHoliday(addDays(date, date.getDay() === 6 ? 2 : 1), `${name} (additional public holiday)`);
    }
    return date;
  };

  addFixedHoliday(1, 1, "New Year's Day");
  addFixedHoliday(1, 26, 'Australia Day');

  const easter = easterSunday(year);
  addHoliday(addDays(easter, -2), 'Good Friday');
  addHoliday(addDays(easter, -1), 'Easter Saturday');
  addHoliday(easter, 'Easter Sunday');
  addHoliday(addDays(easter, 1), 'Easter Monday');

  addFixedHoliday(4, 25, 'Anzac Day', false);
  addHoliday(nthWeekdayOfMonth(year, 4, 1, 1), 'Labour Day');
  addHoliday(nthWeekdayOfMonth(year, 9, 1, 1), "King's Birthday");
  const ekkaDay = nthWeekdayOfMonth(year, 7, 3, 2);
  addHoliday(ekkaDay, 'Brisbane Ekka Show Day');
  addHoliday(addDays(ekkaDay, -((ekkaDay.getDay() + 6) % 7)), 'City of Moreton Bay Show Holiday');

  const christmas = new Date(year, 11, 25);
  addHoliday(christmas, 'Christmas Day');
  if (christmas.getDay() === 0 || christmas.getDay() === 6) {
    addHoliday(addDays(christmas, 2), 'Christmas Day (additional public holiday)');
  }
  const boxingDay = new Date(year, 11, 26);
  addHoliday(boxingDay, 'Boxing Day');
  if (boxingDay.getDay() === 0 || boxingDay.getDay() === 6) {
    addHoliday(addDays(boxingDay, 2), 'Boxing Day (additional public holiday)');
  }

  return holidays;
}

export function getChineseTraditionalFestivals(year: number): HolidayMap {
  const holidays: HolidayMap = {};
  const addHoliday = (date: Date, name: string) => {
    const key = toYMD(date);
    holidays[key] = [...(holidays[key] || []), { name, icon: CHINESE_HOLIDAY_ICON }];
  };
  const lunarDate = (date: Date) => {
    const parts = chineseCalendarFormatter.formatToParts(date);
    const month = parts.find(part => part.type === 'month')?.value;
    const day = parts.find(part => part.type === 'day')?.value;
    return {
      month: month ? Number.parseInt(month, 10) : Number.NaN,
      day: day ? Number.parseInt(day, 10) : Number.NaN,
    };
  };

  const lunarNewYearEve = new Set<string>();
  for (let month = 0; month < 12; month += 1) {
    for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day += 1) {
      const date = new Date(year, month, day, 12);
      const key = toYMD(date);
      const lunar = lunarDate(date);
      if (lunar.month === 1 && lunar.day === 1) addHoliday(date, 'Lunar New Year');
      if (lunar.month === 1 && lunar.day === 15) addHoliday(date, 'Lantern Festival');
      if (lunar.month === 5 && lunar.day === 5) addHoliday(date, 'Dragon Boat Festival');
      if (lunar.month === 8 && lunar.day === 15) addHoliday(date, 'Mid-Autumn Festival');
      if (lunar.month === 12) {
        const nextLunar = lunarDate(new Date(year, month, day + 1, 12));
        if (nextLunar.month === 1 && nextLunar.day === 1) lunarNewYearEve.add(key);
      }
    }
  }

  lunarNewYearEve.forEach(date => {
    addHoliday(new Date(`${date}T12:00:00`), "Lunar New Year's Eve");
  });

  const yearWithinCentury = year % 100;
  const qingmingDay = Math.floor(yearWithinCentury * 0.2422 + 4.81) - Math.floor(yearWithinCentury / 4);
  addHoliday(new Date(year, 3, qingmingDay, 12), 'Qingming Festival');
  addHoliday(new Date(year, 9, 1, 12), 'National Day');

  return holidays;
}
