export const EVENT_TYPES = Object.freeze([
  'Workshop',
  'Webinar',
  'Seminar',
  'Moot Court',
  'Exhibition',
  'In Conversation With Session',
  'Podcast',
  'Others',
]);

export const findCanonicalEventType = (value) => {
  if (!value || typeof value !== 'string') return '';
  const cleaned = value.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!cleaned) return '';
  return EVENT_TYPES.find((item) => item.toLowerCase() === cleaned) || '';
};

export const isValidEventType = (value) => Boolean(findCanonicalEventType(value));

export const normalizeEventTypeForDropdown = (value) => {
  if (!value || !String(value).trim()) return '';
  return findCanonicalEventType(value) || 'Others';
};

export const getLegacyEventTypeNote = (value) => {
  if (!value || !String(value).trim()) return '';
  const canonical = findCanonicalEventType(value);
  return canonical ? '' : String(value).trim();
};

export const matchesEventTypeFilter = (storedValue, filterValue) => {
  if (!filterValue || filterValue === 'all') return true;
  const normalizedStored = normalizeEventTypeForDropdown(storedValue) || 'Others';
  return normalizedStored === filterValue;
};
