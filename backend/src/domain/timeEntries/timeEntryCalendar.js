const CALENDAR_DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Zurich',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function isSameCalendarDay(firstDate, secondDate) {
  return calendarDateKey(firstDate) === calendarDateKey(secondDate);
}

export function formatCalendarDate(date) {
  const { day, month, year } = calendarDateParts(date);
  return `${day}.${month}.${year}`;
}

function calendarDateKey(date) {
  const { year, month, day } = calendarDateParts(date);
  return `${year}-${month}-${day}`;
}

function calendarDateParts(date) {
  return Object.fromEntries(
    CALENDAR_DATE_FORMAT.formatToParts(date).map(({ type, value }) => [type, value]),
  );
}
