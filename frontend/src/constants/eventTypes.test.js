import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENT_TYPES,
  findCanonicalEventType,
  getLegacyEventTypeNote,
  isValidEventType,
  matchesEventTypeFilter,
  normalizeEventTypeForDropdown,
} from './eventTypes.js';

test('EVENT_TYPES preserves exact required order', () => {
  assert.deepEqual(EVENT_TYPES, [
    'Workshop',
    'Webinar',
    'Seminar',
    'Moot Court',
    'Exhibition',
    'In Conversation With Session',
    'Podcast',
    'Others',
  ]);
});

test('normalizes whitespace/case and preserves legacy out-of-list values safely', () => {
  assert.equal(findCanonicalEventType('Webinar '), 'Webinar');
  assert.equal(isValidEventType('in conversation with session'), true);
  assert.equal(isValidEventType('test _event_01'), false);

  assert.equal(normalizeEventTypeForDropdown('Webinar '), 'Webinar');
  assert.equal(normalizeEventTypeForDropdown('test _event_01'), 'Others');
  assert.equal(getLegacyEventTypeNote('test _event_01'), 'test _event_01');
  assert.equal(getLegacyEventTypeNote('Webinar '), '');
});

test('matchesEventTypeFilter keeps legacy events discoverable under Others', () => {
  assert.equal(matchesEventTypeFilter('Webinar ', 'Webinar'), true);
  assert.equal(matchesEventTypeFilter('test _event_01', 'Others'), true);
  assert.equal(matchesEventTypeFilter('test _event_01', 'Workshop'), false);
});
