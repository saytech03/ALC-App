import { from12HourParts, to12HourParts } from '../utils/timeFormat';

const HOURS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const MINUTES = Array.from({ length: 60 }, (_, idx) => String(idx).padStart(2, '0'));

const selectClass =
  'rounded-lg border border-gray-300 bg-white px-2.5 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

/**
 * Unambiguous 12-hour AM/PM time picker that emits 24-hour "HH:mm" strings for API compatibility.
 */
const Time12HourInput = ({ value, onChange, required = false, labelPrefix = 'Time' }) => {
  const parts = to12HourParts(value);

  const updatePart = (field, nextVal) => {
    const nextParts = {
      hour: parts.hour || '12',
      minute: parts.minute || '00',
      period: parts.period || 'AM',
      [field]: nextVal,
    };

    if (!nextParts.hour || nextParts.minute === '') {
      onChange('');
      return;
    }

    onChange(from12HourParts(nextParts));
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        aria-label={`${labelPrefix} hour`}
        className={selectClass}
        value={parts.hour}
        required={required}
        onChange={(e) => {
          const nextHour = e.target.value;
          if (!nextHour) {
            onChange('');
          } else {
            updatePart('hour', nextHour);
          }
        }}
      >
        <option value="">HH</option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h.padStart(2, '0')}
          </option>
        ))}
      </select>

      <span className="font-semibold text-gray-500">:</span>

      <select
        aria-label={`${labelPrefix} minute`}
        className={selectClass}
        value={parts.minute}
        required={required}
        onChange={(e) => {
          const nextMinute = e.target.value;
          if (nextMinute === '') {
            onChange('');
          } else {
            updatePart('minute', nextMinute);
          }
        }}
      >
        <option value="">MM</option>
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>

      <div className="inline-flex rounded-lg border border-gray-300 bg-white p-0.5">
        {['AM', 'PM'].map((periodOption) => {
          const isActive = (parts.period || 'AM') === periodOption;
          return (
            <button
              key={periodOption}
              type="button"
              aria-label={`${labelPrefix} ${periodOption}`}
              onClick={() => updatePart('period', periodOption)}
              className={`rounded-md px-2.5 py-2 text-xs font-semibold transition ${
                isActive ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {periodOption}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Time12HourInput;
