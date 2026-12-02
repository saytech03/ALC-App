const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const pad2 = (value) => String(value).padStart(2, '0');

export const parseTimeTo24Hour = (value) => {
  if (!value || typeof value !== 'string') return '';
  const cleaned = value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b([ap])\.?m\.?\b/gi, (_, letter) => `${letter.toUpperCase()}M`);

  const amPmMatch = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (amPmMatch) {
    let hours = Number(amPmMatch[1]);
    const minutes = Number(amPmMatch[2]);
    const period = amPmMatch[3].toUpperCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return '';
    if (period === 'AM' && hours === 12) hours = 0;
    if (period === 'PM' && hours !== 12) hours += 12;
    return `${pad2(hours)}:${pad2(minutes)}`;
  }

  const h24Match = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (h24Match) {
    const hours = Number(h24Match[1]);
    const minutes = Number(h24Match[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
    return `${pad2(hours)}:${pad2(minutes)}`;
  }

  return '';
};

export const to12HourParts = (value) => {
  const time24 = parseTimeTo24Hour(value);
  if (!time24) {
    return { hour: '', minute: '', period: 'AM' };
  }
  const [hours24, minutes] = time24.split(':').map(Number);
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return {
    hour: String(hour12),
    minute: pad2(minutes),
    period,
  };
};

export const from12HourParts = ({ hour, minute, period }) => {
  if (!hour || minute === '' || minute === undefined || !period) return '';
  let hours24 = Number(hour);
  const minutesNum = Number(minute);
  if (
    !Number.isInteger(hours24) ||
    hours24 < 1 ||
    hours24 > 12 ||
    !Number.isInteger(minutesNum) ||
    minutesNum < 0 ||
    minutesNum > 59
  ) {
    return '';
  }
  const normalizedPeriod = String(period).toUpperCase();
  if (normalizedPeriod === 'AM') {
    if (hours24 === 12) hours24 = 0;
  } else if (normalizedPeriod === 'PM') {
    if (hours24 !== 12) hours24 += 12;
  } else {
    return '';
  }
  return `${pad2(hours24)}:${pad2(minutesNum)}`;
};

export const formatTime12Hour = (value) => {
  const time24 = parseTimeTo24Hour(value);
  if (!time24) return '';
  const { hour, minute, period } = to12HourParts(time24);
  return `${hour}:${minute} ${period}`;
};

export const timeToMinutes = (value) => {
  const time24 = parseTimeTo24Hour(value);
  if (!time24) return null;
  const [hours, minutes] = time24.split(':').map(Number);
  return hours * 60 + minutes;
};

export const isEndTimeAfterStartTime = (startValue, endValue) => {
  const startMinutes = timeToMinutes(startValue);
  const endMinutes = timeToMinutes(endValue);
  if (startMinutes === null || endMinutes === null) return false;
  return endMinutes > startMinutes;
};

export const utcServerDateTimeToIstParts = (value) => {
  if (!value || typeof value !== 'string') {
    return { date: '', time24: '' };
  }
  const normalized = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  const utcMs = Date.parse(normalized);
  if (!Number.isFinite(utcMs)) {
    return { date: '', time24: '' };
  }
  const istDate = new Date(utcMs + IST_OFFSET_MS);
  return {
    date: `${istDate.getUTCFullYear()}-${pad2(istDate.getUTCMonth() + 1)}-${pad2(istDate.getUTCDate())}`,
    time24: `${pad2(istDate.getUTCHours())}:${pad2(istDate.getUTCMinutes())}`,
  };
};

export const istPartsToUtcServerDateTime = (dateStr, time24) => {
  const normalizedTime = parseTimeTo24Hour(time24);
  if (!dateStr || !normalizedTime) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = normalizedTime.split(':').map(Number);
  if (!year || !month || !day) return '';
  const utcMs = Date.UTC(year, month - 1, day, hour, minute) - IST_OFFSET_MS;
  const utcDate = new Date(utcMs);
  return `${utcDate.getUTCFullYear()}-${pad2(utcDate.getUTCMonth() + 1)}-${pad2(utcDate.getUTCDate())}T${pad2(utcDate.getUTCHours())}:${pad2(utcDate.getUTCMinutes())}:00`;
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatServerDateTimeIst12Hour = (value) => {
  const { date, time24 } = utcServerDateTimeToIstParts(value);
  if (!date || !time24) return '';
  const [year, month, day] = date.split('-').map(Number);
  const time12 = formatTime12Hour(time24);
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}, ${time12} IST`;
};

export const isIstDateTimeAfter = (fromDate, fromTime, untilDate, untilTime) => {
  const fromUtc = istPartsToUtcServerDateTime(fromDate, fromTime);
  const untilUtc = istPartsToUtcServerDateTime(untilDate, untilTime);
  if (!fromUtc || !untilUtc) return false;
  return Date.parse(`${untilUtc}Z`) > Date.parse(`${fromUtc}Z`);
};
