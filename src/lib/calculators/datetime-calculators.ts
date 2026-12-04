import { toCalendarDate } from "./converters-calculators";

/**
 * Date & Time Calculators Logic
 */

// 1. Working Days Calculator
export function calculateWorkingDays(
  startDate: Date | string,
  endDate: Date | string,
  excludeWeekends: boolean = true,
  holidaysList: string[] = [] // Array of "YYYY-MM-DD"
): {
  totalDays: number;
  workingDays: number;
  weekends: number;
  holidaysCount: number;
} {
  try {
    const first = toCalendarDate(startDate);
    const second = toCalendarDate(endDate);
    const [start, end] = first.until(second).days >= 0 ? [first, second] : [second, first];
    const totalDays = start.until(end).days + 1;
    const wholeWeeks = Math.floor(totalDays / 7);
    let weekends = excludeWeekends ? wholeWeeks * 2 : 0;
    for (let day = 0; excludeWeekends && day < totalDays % 7; day++) {
      if ((start.dayOfWeek - 1 + day) % 7 >= 5) weekends++;
    }
    let holidaysCount = 0;
    for (const holiday of new Set(holidaysList)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(holiday)) continue;
      try {
        const date = toCalendarDate(holiday);
        if (start.until(date).days >= 0 && date.until(end).days >= 0 && (!excludeWeekends || date.dayOfWeek < 6)) {
          holidaysCount++;
        }
      } catch {
        // Ignore invalid dates in the optional holiday list.
      }
    }
    return { totalDays, workingDays: totalDays - weekends - holidaysCount, weekends, holidaysCount };
  } catch {
    return { totalDays: 0, workingDays: 0, weekends: 0, holidaysCount: 0 };
  }
}

// 2. Timezone Meeting Planner
export interface HourOverlapSlot {
  hour24: number;
  label: string;
  zones: Array<{
    zone: string;
    formattedTime: string;
    status: "business" | "overlap" | "sleep"; // green, yellow, red
  }>;
}

export function planMeetingOverlap(
  baseDate: Date | string,
  selectedZones: string[]
): HourOverlapSlot[] {
  const slots: HourOverlapSlot[] = [];

  let start: number;
  let end: number;
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  try {
    const day = toCalendarDate(baseDate);
    start = day.toZonedDateTime(localZone).epochMilliseconds;
    end = day.add({ days: 1 }).toZonedDateTime(localZone).epochMilliseconds;
  } catch {
    return slots;
  }
  const localTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric", minute: "2-digit", timeZoneName: "short",
  });
  for (let instant = start; instant < end; instant += 3_600_000) {
    const checkDate = new Date(instant);

    const zonesData = selectedZones.map((zone) => {
      // Get hour in target zone
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        hour: "numeric",
        hour12: false,
      });
      const formattedHour = parseInt(formatter.format(checkDate), 10);
      
      const timeFormatter = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      const formattedTime = timeFormatter.format(checkDate);

      // Determine status
      let status: "business" | "overlap" | "sleep" = "sleep";
      if (formattedHour >= 9 && formattedHour < 18) {
        status = "business"; // 9 AM - 6 PM
      } else if ((formattedHour >= 7 && formattedHour < 9) || (formattedHour >= 18 && formattedHour < 22)) {
        status = "overlap";  // 7-9 AM or 6-10 PM
      }

      return {
        zone,
        formattedTime,
        status,
      };
    });

    slots.push({
      hour24: checkDate.getHours(),
      label: localTime.format(checkDate),
      zones: zonesData,
    });
  }

  return slots;
}
