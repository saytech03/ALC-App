import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatServerDateTimeIst12Hour,
  formatTime12Hour,
  from12HourParts,
  isEndTimeAfterStartTime,
  isIstDateTimeAfter,
  istPartsToUtcServerDateTime,
  parseTimeTo24Hour,
  to12HourParts,
  utcServerDateTimeToIstParts,
} from './timeFormat.js';

test('parseTimeTo24Hour parses 12-hour AM/PM and 24-hour inputs accurately', () => {
  assert.equal(parseTimeTo24Hour('12:00 AM'), '00:00');
  assert.equal(parseTimeTo24Hour('12:00 PM'), '12:00');
  assert.equal(parseTimeTo24Hour('2:30 PM'), '14:30');
  assert.equal(parseTimeTo24Hour('09:05:00'), '09:05');
  assert.equal(parseTimeTo24Hour('17:45:00'), '17:45');
  assert.equal(parseTimeTo24Hour('13:00 PM'), '');
});

test('to12HourParts and from12HourParts round-trip edge hours', () => {
  assert.deepEqual(to12HourParts('00:15:00'), { hour: '12', minute: '15', period: 'AM' });
  assert.deepEqual(to12HourParts('12:00:00'), { hour: '12', minute: '00', period: 'PM' });
  assert.deepEqual(to12HourParts('17:05:00'), { hour: '5', minute: '05', period: 'PM' });

  assert.equal(from12HourParts({ hour: '12', minute: '15', period: 'AM' }), '00:15');
  assert.equal(from12HourParts({ hour: '12', minute: '00', period: 'PM' }), '12:00');
  assert.equal(from12HourParts({ hour: '5', minute: '05', period: 'PM' }), '17:05');
});

test('formatTime12Hour displays 12-hour AM/PM strings', () => {
  assert.equal(formatTime12Hour('07:00:00'), '7:00 AM');
  assert.equal(formatTime12Hour('17:45:00'), '5:45 PM');
  assert.equal(formatTime12Hour('00:00:00'), '12:00 AM');
  assert.equal(formatTime12Hour('12:30:00'), '12:30 PM');
});

test('isEndTimeAfterStartTime validates time order correctly', () => {
  assert.equal(isEndTimeAfterStartTime('09:00', '10:00'), true);
  assert.equal(isEndTimeAfterStartTime('11:30 AM', '1:00 PM'), true);
  assert.equal(isEndTimeAfterStartTime('14:00', '14:00'), false);
  assert.equal(isEndTimeAfterStartTime('15:00', '14:30'), false);
});

test('IST <-> UTC server datetime conversions keep exact +05:30 offset', () => {
  const utc = istPartsToUtcServerDateTime('2026-12-02', '18:46');
  assert.equal(utc, '2026-12-02T13:16:00');

  const ist = utcServerDateTimeToIstParts('2026-12-02T13:16:00');
  assert.deepEqual(ist, { date: '2026-12-02', time24: '18:46' });

  assert.equal(formatServerDateTimeIst12Hour('2026-12-02T13:16:00'), '2 Dec 2026, 6:46 PM IST');
  assert.equal(isIstDateTimeAfter('2026-12-02', '18:46', '2026-12-02', '20:09'), true);
  assert.equal(isIstDateTimeAfter('2026-12-02', '18:46', '2026-12-02', '18:46'), false);
});
