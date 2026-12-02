import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  Bell,
  Calendar,
  CheckCircle,
  Clock,
  Edit,
  Image,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import AdNavbar from '../components/AdNavbar';
import Time12HourInput from '../components/Time12HourInput';
import { useAuth } from '../store/AuthContext';
import authService from '../store/authService';
import {
  EVENT_TYPES,
  getLegacyEventTypeNote,
  isValidEventType,
  normalizeEventTypeForDropdown,
} from '../constants/eventTypes';
import {
  POSTER_SPEC,
  validatePosterFile,
  validatePosterFileMetadata,
} from '../constants/posterConfig';
import {
  formatServerDateTimeIst12Hour,
  formatTime12Hour,
  isEndTimeAfterStartTime,
  isIstDateTimeAfter,
  parseTimeTo24Hour,
  utcServerDateTimeToIstParts,
} from '../utils/timeFormat';

const initialUpcomingForm = {
  image: null,
  typeOfEvent: '',
  eventName: '',
  hostedBy: 'true',
  eventType: 'true',
  eventDate: '',
  eventStartTime: '',
  eventEndTime: '',
  eventOverview: '',
  eventSpeakerOverview: '',
};

const initialArchivedForm = {
  archievedEventName: '',
  archievedEventSpeakerName: '',
  archievedEventSpeakerDesignation: '',
  archievedEventDate: '',
  image1: null,
  image2: null,
};

const toTimeInput = (value) => parseTimeTo24Hour(value ? String(value) : '');
const eventStatus = (event) => event?.statusLabel?.replace('archieved', 'archived') || (event?.status ? 'upcoming' : 'archived');

const readApiMessage = (error, fallback) => {
  if (error?.status === 401 || error?.code === 'SESSION_EXPIRED') {
    return 'Your admin session has expired. Please sign in again.';
  }
  if (error?.status === 403) {
    return 'You do not have permission to access this admin feature. Please sign in with an authorized admin account.';
  }
  if (error?.status === 404) {
    return error?.data?.message || 'Requested event could not be found.';
  }
  if (error?.status === 413) {
    return 'Maximum upload size exceeded. Please use a smaller image.';
  }
  if (error?.status === 429) {
    return 'Too many requests. Please wait a moment and try again.';
  }
  if (error?.status >= 500) {
    return 'The server ran into a problem while processing your request. Please try again shortly.';
  }
  const msg = error?.message || '';
  if (!msg || /status\s+\d{3}/i.test(msg)) {
    return fallback;
  }
  return msg;
};

const inputClass = 'w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

const Field = ({ label, children }) => (
  <label className="block text-sm font-medium text-gray-700">
    <span className="mb-2 block">{label}</span>
    {children}
  </label>
);

const UpcomingFields = ({
  form,
  setFormValue,
  setImageValue,
  preview,
  setPreview,
  createMode = false,
  legacyTypeNote = '',
  posterError = '',
  posterMeta = null,
}) => (
  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
    <Field label="Type of Event *">
      <select className={inputClass} value={form.typeOfEvent} onChange={(e) => setFormValue('typeOfEvent', e.target.value)} required={createMode}>
        <option value="">Select type of event</option>
        {EVENT_TYPES.map((typeOption) => (
          <option key={typeOption} value={typeOption}>
            {typeOption}
          </option>
        ))}
      </select>
      {legacyTypeNote && (
        <span className="mt-1 block text-xs text-amber-700">
          Legacy stored value: &ldquo;{legacyTypeNote}&rdquo; (mapped to &ldquo;Others&rdquo; for editing)
        </span>
      )}
    </Field>
    <Field label="Event Name *">
      <input className={inputClass} value={form.eventName} onChange={(e) => setFormValue('eventName', e.target.value)} placeholder="Art & Law Summit" required={createMode} />
    </Field>
    <Field label="Hosted By *">
      <input className={`${inputClass} cursor-not-allowed bg-gray-100 text-gray-600`} value="ArtLawCommunion" readOnly />
    </Field>
    <Field label="Event Type *">
      <select className={inputClass} value={form.eventType} onChange={(e) => setFormValue('eventType', e.target.value)}>
        <option value="true">Online</option>
        <option value="false">Offline</option>
      </select>
    </Field>
    <Field label="Event Date *">
      <input type="date" className={inputClass} value={form.eventDate} onChange={(e) => setFormValue('eventDate', e.target.value)} required={createMode} />
    </Field>
    <div className="md:col-span-2">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Start Time (IST, AM/PM) *">
          <Time12HourInput
            value={form.eventStartTime}
            onChange={(next) => setFormValue('eventStartTime', next)}
            required={createMode}
            labelPrefix="Start time"
          />
          {form.eventStartTime && (
            <span className="mt-1 block text-xs text-gray-500">Selected: {formatTime12Hour(form.eventStartTime)} IST</span>
          )}
        </Field>
        <Field label="End Time (IST, AM/PM) *">
          <Time12HourInput
            value={form.eventEndTime}
            onChange={(next) => setFormValue('eventEndTime', next)}
            required={createMode}
            labelPrefix="End time"
          />
          {form.eventEndTime && (
            <span className="mt-1 block text-xs text-gray-500">Selected: {formatTime12Hour(form.eventEndTime)} IST</span>
          )}
        </Field>
      </div>
      {form.eventStartTime && form.eventEndTime && !isEndTimeAfterStartTime(form.eventStartTime, form.eventEndTime) && (
        <p className="mt-2 text-xs font-medium text-red-600">
          End time must be after start time.
        </p>
      )}
    </div>
    <Field label="Event Overview *">
      <textarea className={inputClass} rows={5} value={form.eventOverview} onChange={(e) => setFormValue('eventOverview', e.target.value)} required={createMode} />
    </Field>
    <Field label="Speaker Overview *">
      <textarea className={inputClass} rows={5} value={form.eventSpeakerOverview} onChange={(e) => setFormValue('eventSpeakerOverview', e.target.value)} required={createMode} />
    </Field>
    <div className="md:col-span-2">
      <Field label={createMode ? 'Event Poster *' : 'Event Poster'}>
        <div className="space-y-3 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            {preview ? (
              <div className="relative aspect-video w-64 overflow-hidden rounded-lg border border-gray-200 bg-white">
                <img src={preview} alt="Event poster preview" className="h-full w-full object-cover" />
              </div>
            ) : (
              <div className="flex aspect-video w-64 flex-col items-center justify-center rounded-lg border border-gray-200 bg-white text-xs text-gray-400">
                <Image className="mb-1 h-6 w-6" />
                <span>16:9 Preview</span>
              </div>
            )}
            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-gray-900 px-4 py-3 text-sm font-semibold text-white hover:bg-black">
                <Upload className="h-4 w-4" />
                {preview ? 'Replace Poster' : 'Upload Poster'}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    setImageValue('image', file, setPreview);
                  }}
                />
              </label>
              {posterMeta?.width && posterMeta?.height && (
                <p className="text-xs font-medium text-green-700">
                  Selected image: {posterMeta.width} × {posterMeta.height} px
                </p>
              )}
              <p className="text-xs text-gray-500">{POSTER_SPEC.HELPER_TEXT}</p>
            </div>
          </div>
          {posterError && (
            <p className="text-xs font-medium text-red-600">{posterError}</p>
          )}
        </div>
      </Field>
    </div>
  </div>
);

const CreateEvent = () => {
  const [activeTab, setActiveTab] = useState('create');
  const [loading, setLoading] = useState(false);
  const [createForm, setCreateForm] = useState(initialUpcomingForm);
  const [createPreview, setCreatePreview] = useState('');
  const [createPosterError, setCreatePosterError] = useState('');
  const [createPosterMeta, setCreatePosterMeta] = useState(null);
  const [createdEvent, setCreatedEvent] = useState(null);

  const [filters, setFilters] = useState({ query: '', status: 'all', typeOfEvent: 'all' });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchAuthError, setSearchAuthError] = useState(false);
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);

  const { adminLogout } = useAuth();
  const navigate = useNavigate();

  const [upcomingForm, setUpcomingForm] = useState(initialUpcomingForm);
  const [upcomingPreview, setUpcomingPreview] = useState('');
  const [upcomingPosterError, setUpcomingPosterError] = useState('');
  const [upcomingPosterMeta, setUpcomingPosterMeta] = useState(null);
  const [archivedForm, setArchivedForm] = useState(initialArchivedForm);
  const [archivedPreview1, setArchivedPreview1] = useState('');
  const [archivedPreview2, setArchivedPreview2] = useState('');
  const [detailRows, setDetailRows] = useState([{ key: '', value: '' }]);
  const [takeaways, setTakeaways] = useState(['']);
  const [participants, setParticipants] = useState([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [registrationWindow, setRegistrationWindow] = useState({
    fromDate: '',
    fromTime: '',
    untilDate: '',
    untilTime: '',
  });
  const [notification, setNotification] = useState({ subject: '', content: '' });

  const selectedEventId = selectedEvent?.eventId || '';
  const selectedStatus = useMemo(() => eventStatus(selectedEvent), [selectedEvent]);
  const isUpcomingEvent = selectedStatus === 'upcoming';
  const isArchivedEvent = selectedStatus === 'archived';

  const setFormValue = (setter, field, value) => {
    setter((current) => ({ ...current, [field]: value }));
  };

  const setImageValue = (setter, previewSetter, field, file, errorSetter, metaSetter) => {
    if (!file) {
      setter((current) => ({ ...current, [field]: null }));
      previewSetter('');
      errorSetter?.('');
      metaSetter?.(null);
      return;
    }

    const metaError = validatePosterFileMetadata(file);
    if (metaError) {
      setter((current) => ({ ...current, [field]: null }));
      errorSetter?.(metaError);
      metaSetter?.(null);
      toast.error(metaError);
      return;
    }

    errorSetter?.('');
    setter((current) => ({ ...current, [field]: file }));
    previewSetter((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const setValidatedPosterValue = async (setter, previewSetter, errorSetter, metaSetter, field, file, fallbackPreview = '') => {
    if (!file) return;
    const result = await validatePosterFile(file);
    if (!result.valid) {
      setter((current) => ({ ...current, [field]: null }));
      previewSetter(fallbackPreview);
      errorSetter(result.error);
      metaSetter(null);
      toast.error(result.error);
      return;
    }
    errorSetter('');
    metaSetter({ width: result.width, height: result.height });
    setter((current) => ({ ...current, [field]: file }));
    previewSetter((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return result.previewUrl;
    });
  };

  const bindForm = (setter) => (field, value) => {
    setFormValue(setter, field, value);
  };

  const buildArchivedPayload = () => ({
    ...archivedForm,
    archeivedEventDetails: JSON.stringify(
      detailRows.reduce((details, row) => {
        if (row.key.trim()) details[row.key.trim()] = row.value.trim();
        return details;
      }, {})
    ),
    archievedEventKeyTakeaways: JSON.stringify(takeaways.map((item) => item.trim()).filter(Boolean)),
  });

  const handleAuthFailure = useCallback((error) => {
    if (error?.status === 401 || error?.code === 'SESSION_EXPIRED') {
      adminLogout();
      toast.error('Your admin session has expired. Please sign in again.');
      navigate('/admin-75321?reason=expired', { replace: true });
      return true;
    }
    return false;
  }, [adminLogout, navigate]);

  const searchEvents = useCallback(async () => {
    setSearchLoading(true);
    setSearchError('');
    setSearchAuthError(false);
    try {
      const response = await authService.searchEvents({
        query: filters.query,
        status: filters.status,
        typeOfEvent: filters.typeOfEvent,
      });
      const loadedEvents = response.data || [];
      setEvents(loadedEvents);
      setSelectedEvent((current) => loadedEvents.find((event) => event.eventId === current?.eventId) || loadedEvents[0] || null);
    } catch (error) {
      setEvents([]);
      setSelectedEvent(null);
      if (handleAuthFailure(error)) return;
      setSearchAuthError(error?.status === 403);
      setSearchError(readApiMessage(error, 'Unable to load events right now. Please try again.'));
    } finally {
      setSearchLoading(false);
    }
  }, [filters.query, filters.status, filters.typeOfEvent, handleAuthFailure]);

  useEffect(() => {
    if (activeTab !== 'manage') return;
    const searchTimer = setTimeout(() => {
      searchEvents();
    }, 350);

    return () => clearTimeout(searchTimer);
  }, [activeTab, filters.query, filters.status, filters.typeOfEvent, searchEvents]);

  useEffect(() => {
    if (!selectedEvent) return;

    setUpcomingForm({
      image: null,
      typeOfEvent: normalizeEventTypeForDropdown(selectedEvent.typeOfEvent),
      eventName: selectedEvent.eventName || '',
      hostedBy: 'true',
      eventType: String(selectedEvent.eventType ?? true),
      eventDate: selectedEvent.eventDate || '',
      eventStartTime: toTimeInput(selectedEvent.eventStartTime),
      eventEndTime: toTimeInput(selectedEvent.eventEndTime),
      eventOverview: selectedEvent.eventOverview || '',
      eventSpeakerOverview: selectedEvent.eventSpeakerOverview || '',
    });
    setUpcomingPreview(selectedEvent.image || '');
    setUpcomingPosterError('');
    setUpcomingPosterMeta(null);
    setArchivedForm({
      archievedEventName: selectedEvent.archievedEventName || '',
      archievedEventSpeakerName: selectedEvent.archievedEventSpeakerName || '',
      archievedEventSpeakerDesignation: selectedEvent.archievedEventSpeakerDesignation || '',
      archievedEventDate: selectedEvent.archievedEventDate || '',
      image1: null,
      image2: null,
    });
    setArchivedPreview1(selectedEvent.image1 || '');
    setArchivedPreview2(selectedEvent.image2 || '');
    setDetailRows(
      Object.entries(selectedEvent.archeivedEventDetails || {}).length
        ? Object.entries(selectedEvent.archeivedEventDetails).map(([key, value]) => ({ key, value: String(value ?? '') }))
        : [{ key: '', value: '' }]
    );
    setTakeaways(selectedEvent.archievedEventKeyTakeaways?.length ? selectedEvent.archievedEventKeyTakeaways : ['']);
    setParticipants([]);

    const openFromIst = utcServerDateTimeToIstParts(selectedEvent.registrationOpenFrom);
    const openUntilIst = utcServerDateTimeToIstParts(selectedEvent.registrationOpenUntil);
    setRegistrationWindow({
      fromDate: openFromIst.date,
      fromTime: openFromIst.time24,
      untilDate: openUntilIst.date,
      untilTime: openUntilIst.time24,
    });
  }, [selectedEvent]);

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!isValidEventType(createForm.typeOfEvent)) {
      toast.error('Please select a valid Type of Event.');
      return;
    }
    if (!createForm.eventStartTime || !createForm.eventEndTime) {
      toast.error('Please select both start time and end time.');
      return;
    }
    if (!isEndTimeAfterStartTime(createForm.eventStartTime, createForm.eventEndTime)) {
      toast.error('End time must be after start time.');
      return;
    }
    if (!createForm.image) {
      const msg = 'Please upload an event poster image (recommended: 1280 x 720 px, JPG or PNG).';
      setCreatePosterError(msg);
      toast.error(msg);
      return;
    }
    if (createPosterError) {
      toast.error(createPosterError);
      return;
    }
    setLoading(true);
    try {
      const response = await authService.createUpcomingEvent(createForm);
      setCreatedEvent(response.data);
      setCreateForm(initialUpcomingForm);
      setCreatePreview('');
      setCreatePosterError('');
      setCreatePosterMeta(null);
      toast.success(`${response.message || 'Upcoming event created.'} ID: ${response.data?.eventId}`);
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Failed to create event.'));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateUpcoming = async (event) => {
    event.preventDefault();
    if (upcomingForm.typeOfEvent && !isValidEventType(upcomingForm.typeOfEvent)) {
      toast.error('Please select a valid Type of Event.');
      return;
    }
    if (upcomingForm.eventStartTime && upcomingForm.eventEndTime && !isEndTimeAfterStartTime(upcomingForm.eventStartTime, upcomingForm.eventEndTime)) {
      toast.error('End time must be after start time.');
      return;
    }
    setLoading(true);
    try {
      const response = await authService.updateUpcomingEvent(selectedEventId, upcomingForm);
      setSelectedEvent(response.data);
      toast.success(response.message || 'Upcoming event updated.');
      searchEvents();
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Failed to update upcoming event.'));
    } finally {
      setLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!selectedEventId) return;
    if (!window.confirm(`Archive event ${selectedEventId}?`)) return;
    setLoading(true);
    try {
      const response = await authService.archiveEvent(selectedEventId);
      setSelectedEvent(response.data);
      toast.success(response.message || 'Event status changed to archived.');
      searchEvents();
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Failed to archive event.'));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateArchived = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await authService.updateArchivedEvent(selectedEventId, buildArchivedPayload());
      setSelectedEvent(response.data);
      toast.success(response.message || 'Archived event updated.');
      searchEvents();
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Failed to update archived event.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedEventId || !window.confirm(`Delete event ${selectedEventId}? This action cannot be undone.`)) return;
    setLoading(true);
    try {
      const response = await authService.deleteEvent(selectedEventId);
      toast.success(response.message || 'Event deleted successfully.');
      setEvents((current) => current.filter((event) => event.eventId !== selectedEventId));
      setSelectedEvent(null);
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Failed to delete event.'));
    } finally {
      setLoading(false);
    }
  };

  const loadParticipants = async () => {
    if (!selectedEventId) return;
    setParticipantsLoading(true);
    try {
      const response = await authService.getEventParticipants(selectedEventId);
      setParticipants(response.data || []);
      toast.success(response.message || 'Participants loaded.');
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Unable to load participants.'));
    } finally {
      setParticipantsLoading(false);
    }
  };

  const updateRegistrationWindow = async (event) => {
    event.preventDefault();
    const { fromDate, fromTime, untilDate, untilTime } = registrationWindow;
    if (!fromDate || !fromTime || !untilDate || !untilTime) {
      toast.error('Please select date and 12-hour AM/PM time for both opening and closing times.');
      return;
    }
    if (!isIstDateTimeAfter(fromDate, fromTime, untilDate, untilTime)) {
      toast.error('Registration closing time must be after opening time.');
      return;
    }
    setLoading(true);
    try {
      const response = await authService.updateEventRegistrationWindow(selectedEventId, {
        registration_open_from: `${fromDate}T${fromTime}`,
        registration_open_until: `${untilDate}T${untilTime}`,
      });
      toast.success(response.message || 'Registration window updated.');
      searchEvents();
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Failed to update registration window.'));
    } finally {
      setLoading(false);
    }
  };

  const notifyParticipants = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await authService.notifyEventParticipants(selectedEventId, notification);
      setNotification({ subject: '', content: '' });
      toast.success(response.message || 'Broadcast email queued successfully.');
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast.error(readApiMessage(error, 'Failed to send notification.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full ai-bg">
      <AdNavbar />
      <main className="mx-auto max-w-7xl px-4 py-8 pt-32 md:px-6">
        <section className="overflow-hidden rounded-2xl bg-white/95 shadow-2xl backdrop-blur-sm">
          <div className="border-b border-gray-200 px-6 pt-6 md:px-8">
            <h1 className="text-3xl font-bold text-gray-900">Events API Admin</h1>
            <div className="mt-6 flex flex-wrap gap-5">
              {[
                ['create', Calendar, 'Create Upcoming Event'],
                ['manage', Search, 'Manage Events'],
              ].map(([key, Icon, label]) => (
                <button key={key} onClick={() => setActiveTab(key)} className={`flex items-center gap-2 border-b-2 px-2 pb-4 text-sm font-semibold ${activeTab === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 md:p-8">
            {activeTab === 'create' && (
              <form onSubmit={handleCreate} className="space-y-6">
                {createdEvent?.eventId && (
                  <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-800">
                    <CheckCircle className="h-5 w-5" />
                    <span>Created event ID: <strong>{createdEvent.eventId}</strong></span>
                  </div>
                )}
                <UpcomingFields
                  form={createForm}
                  setFormValue={bindForm(setCreateForm)}
                  setImageValue={(field, file, previewSetter) =>
                    setValidatedPosterValue(setCreateForm, previewSetter, setCreatePosterError, setCreatePosterMeta, field, file, '')
                  }
                  preview={createPreview}
                  setPreview={setCreatePreview}
                  posterError={createPosterError}
                  posterMeta={createPosterMeta}
                  createMode
                />
                <button disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  <Save className="h-5 w-5" />
                  {loading ? 'Creating...' : 'Create Upcoming Event'}
                </button>
              </form>
            )}

            {activeTab === 'manage' && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_1fr]">
                <aside className="space-y-5">
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
                    <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900"><Search className="h-5 w-5" /> Search Events</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        searchEvents();
                      }}
                      className="space-y-3"
                    >
                      <div className="relative">
                        <input
                          className={`${inputClass} pr-10`}
                          value={filters.query}
                          onChange={(e) => setFilters((current) => ({ ...current, query: e.target.value }))}
                          placeholder="Search by speaker or topic name..."
                          aria-label="Search events by speaker or topic name"
                        />
                        {filters.query && (
                          <button
                            type="button"
                            onClick={() => setFilters((current) => ({ ...current, query: '' }))}
                            aria-label="Clear search"
                            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <select className={inputClass} value={filters.status} onChange={(e) => setFilters((current) => ({ ...current, status: e.target.value }))}>
                        <option value="all">All Status</option>
                        <option value="upcoming">Upcoming</option>
                        <option value="archived">Archived</option>
                      </select>
                      <select
                        aria-label="Filter by type of event"
                        className={inputClass}
                        value={filters.typeOfEvent}
                        onChange={(e) => setFilters((current) => ({ ...current, typeOfEvent: e.target.value }))}
                      >
                        <option value="all">All Event Types</option>
                        {EVENT_TYPES.map((typeOption) => (
                          <option key={typeOption} value={typeOption}>
                            {typeOption}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-3 font-semibold text-white hover:bg-black">
                        <RefreshCw className={`h-4 w-4 ${searchLoading ? 'animate-spin' : ''}`} />
                        Search
                      </button>
                    </form>
                    {searchError && (
                      <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{searchError}</span>
                        </div>
                        {searchAuthError && (
                          <button
                            type="button"
                            onClick={() => {
                              adminLogout();
                              navigate('/admin-75321', { replace: true });
                            }}
                            className="mt-2 text-xs font-semibold text-red-800 underline hover:text-red-900"
                          >
                            Sign in with an authorized admin account
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    {events.map((event) => {
                      const speakerSummary = event.archievedEventSpeakerName || event.eventSpeakerOverview;
                      const start12 = formatTime12Hour(event.eventStartTime);
                      const end12 = formatTime12Hour(event.eventEndTime);
                      return (
                        <button key={event.eventId} onClick={() => setSelectedEvent(event)} className={`w-full rounded-xl border p-4 text-left transition ${selectedEvent?.eventId === event.eventId ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                          <div className="flex items-center justify-between gap-3">
                            <strong className="text-gray-900">{event.eventName || event.archievedEventName || 'Untitled event'}</strong>
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${eventStatus(event) === 'upcoming' ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-700'}`}>{eventStatus(event)}</span>
                          </div>
                          {speakerSummary && (
                            <p className="mt-1 line-clamp-1 text-xs text-gray-600">{speakerSummary}</p>
                          )}
                          {(event.eventDate || start12) && (
                            <p className="mt-1 text-xs text-gray-500">
                              {event.eventDate || event.archievedEventDate || ''}
                              {start12 ? ` · ${start12}${end12 ? ` – ${end12}` : ''} IST` : ''}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-gray-400">{event.eventId}</p>
                        </button>
                      );
                    })}
                    {!events.length && !searchLoading && !searchError && (
                      <div className="rounded-xl border border-dashed border-gray-300 p-5 text-center text-sm text-gray-500">
                        <p className="font-medium text-gray-700">No events found</p>
                        {(filters.query.trim() || filters.status !== 'all' || filters.typeOfEvent !== 'all') && (
                          <button
                            type="button"
                            onClick={() => setFilters({ query: '', status: 'all', typeOfEvent: 'all' })}
                            className="mt-2 text-xs font-semibold text-blue-600 underline hover:text-blue-700"
                          >
                            Show all events
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </aside>

                <section className="space-y-6">
                  {!selectedEvent ? (
                    <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-gray-500">
                      <Search className="mx-auto mb-3 h-10 w-10 opacity-60" />
                      Select an event to edit, archive, notify, view participants, or delete.
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl border border-gray-200 bg-white p-5">
                        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                          <div>
                            <p className="text-sm font-semibold text-blue-600">{selectedEvent.eventId}</p>
                            <h2 className="text-2xl font-bold text-gray-900">{selectedEvent.eventName || selectedEvent.archievedEventName || 'Event details'}</h2>
                            <p className="text-sm text-gray-500">
                              Current status: {selectedStatus}
                              {selectedEvent.eventStartTime && (
                                <> · {formatTime12Hour(selectedEvent.eventStartTime)}{selectedEvent.eventEndTime ? ` – ${formatTime12Hour(selectedEvent.eventEndTime)}` : ''} IST</>
                              )}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {selectedStatus === 'upcoming' && (
                              <button onClick={handleArchive} disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-amber-100 px-4 py-2 font-semibold text-amber-800 hover:bg-amber-200">
                                <Archive className="h-4 w-4" /> Archive
                              </button>
                            )}
                            <button onClick={handleDelete} disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-red-100 px-4 py-2 font-semibold text-red-700 hover:bg-red-200">
                              <Trash2 className="h-4 w-4" /> Delete
                            </button>
                          </div>
                        </div>
                      </div>

                      {isUpcomingEvent && (
                        <>
                          <form onSubmit={handleUpdateUpcoming} className="space-y-5 rounded-xl border border-gray-200 bg-white p-5">
                            <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900"><Edit className="h-5 w-5" /> Edit Upcoming Fields</h3>
                            <UpcomingFields
                              form={upcomingForm}
                              setFormValue={bindForm(setUpcomingForm)}
                              setImageValue={(field, file, previewSetter) =>
                                setValidatedPosterValue(
                                  setUpcomingForm,
                                  previewSetter,
                                  setUpcomingPosterError,
                                  setUpcomingPosterMeta,
                                  field,
                                  file,
                                  selectedEvent.image || ''
                                )
                              }
                              preview={upcomingPreview}
                              setPreview={setUpcomingPreview}
                              legacyTypeNote={getLegacyEventTypeNote(selectedEvent.typeOfEvent)}
                              posterError={upcomingPosterError}
                              posterMeta={upcomingPosterMeta}
                            />
                            <button disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                              <Save className="h-4 w-4" /> Save Upcoming Changes
                            </button>
                          </form>

                          <form onSubmit={updateRegistrationWindow} className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
                          <h3 className="flex items-center gap-2 text-lg font-semibold"><Clock className="h-5 w-5" /> Registration Window</h3>
                          <p className="text-sm text-gray-500">Enter the registration opening and closing time in IST (12-hour AM/PM).</p>
                          {(selectedEvent.registrationOpenFrom || selectedEvent.registrationOpenUntil) && (
                            <div className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
                              Current window:{' '}
                              <strong>{formatServerDateTimeIst12Hour(selectedEvent.registrationOpenFrom) || 'Not set'}</strong>
                              {' → '}
                              <strong>{formatServerDateTimeIst12Hour(selectedEvent.registrationOpenUntil) || 'Not set'}</strong>
                            </div>
                          )}
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <Field label="Open From Date *">
                              <input type="date" className={inputClass} value={registrationWindow.fromDate} onChange={(e) => setFormValue(setRegistrationWindow, 'fromDate', e.target.value)} required />
                            </Field>
                            <Field label="Open From Time (IST, AM/PM) *">
                              <Time12HourInput value={registrationWindow.fromTime} onChange={(next) => setFormValue(setRegistrationWindow, 'fromTime', next)} required labelPrefix="Registration open time" />
                            </Field>
                            <Field label="Open Until Date *">
                              <input type="date" className={inputClass} value={registrationWindow.untilDate} onChange={(e) => setFormValue(setRegistrationWindow, 'untilDate', e.target.value)} required />
                            </Field>
                            <Field label="Open Until Time (IST, AM/PM) *">
                              <Time12HourInput value={registrationWindow.untilTime} onChange={(next) => setFormValue(setRegistrationWindow, 'untilTime', next)} required labelPrefix="Registration close time" />
                            </Field>
                          </div>
                          {registrationWindow.fromDate && registrationWindow.fromTime && registrationWindow.untilDate && registrationWindow.untilTime && !isIstDateTimeAfter(registrationWindow.fromDate, registrationWindow.fromTime, registrationWindow.untilDate, registrationWindow.untilTime) && (
                            <p className="text-xs font-medium text-red-600">Registration closing time must be after opening time.</p>
                          )}
                          <button disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-5 py-3 font-semibold text-white hover:bg-black"><Calendar className="h-4 w-4" /> Set Window</button>
                        </form>
                        </>
                      )}

                      {isArchivedEvent && (
                        <>
                          <form onSubmit={handleUpdateArchived} className="space-y-5 rounded-xl border border-gray-200 bg-white p-5">
                            <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900"><Archive className="h-5 w-5" /> Edit Archived Event</h3>
                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                              <Field label="Archived Event Name *"><input className={inputClass} value={archivedForm.archievedEventName} onChange={(e) => setFormValue(setArchivedForm, 'archievedEventName', e.target.value)} required /></Field>
                              <Field label="Speaker Name *"><input className={inputClass} value={archivedForm.archievedEventSpeakerName} onChange={(e) => setFormValue(setArchivedForm, 'archievedEventSpeakerName', e.target.value)} required /></Field>
                              <Field label="Speaker Designation *"><input className={inputClass} value={archivedForm.archievedEventSpeakerDesignation} onChange={(e) => setFormValue(setArchivedForm, 'archievedEventSpeakerDesignation', e.target.value)} required /></Field>
                              <Field label="Archived Event Date *"><input type="date" className={inputClass} value={archivedForm.archievedEventDate} onChange={(e) => setFormValue(setArchivedForm, 'archievedEventDate', e.target.value)} required /></Field>
                            </div>

                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                              {[['image1', archivedPreview1, setArchivedPreview1, 'Primary Archive Image *'], ['image2', archivedPreview2, setArchivedPreview2, 'Secondary Archive Image']].map(([field, preview, previewSetter, label]) => (
                                <Field key={field} label={label}>
                                  <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4">
                                    {preview && <img src={preview} alt={label} className="mb-3 h-32 w-full rounded-lg object-cover" />}
                                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-gray-900 px-4 py-3 text-sm font-semibold text-white hover:bg-black">
                                      <Upload className="h-4 w-4" /> {preview ? 'Replace Image' : 'Upload Image'}
                                      <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" className="hidden" onChange={(e) => setImageValue(setArchivedForm, previewSetter, field, e.target.files?.[0])} />
                                    </label>
                                    <p className="mt-2 text-xs text-gray-500">Formats: JPG, JPEG, PNG · Max size: 5 MB</p>
                                  </div>
                                </Field>
                              ))}
                            </div>

                            <div>
                              <div className="mb-3 flex items-center justify-between">
                                <h4 className="font-semibold text-gray-900">Archived Event Details</h4>
                                <button type="button" onClick={() => setDetailRows((rows) => [...rows, { key: '', value: '' }])} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600"><Plus className="h-4 w-4" /> Add Detail</button>
                              </div>
                              <div className="space-y-3">
                                {detailRows.map((row, index) => (
                                  <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-3">
                                    <input className={inputClass} value={row.key} onChange={(e) => setDetailRows((rows) => rows.map((item, itemIndex) => itemIndex === index ? { ...item, key: e.target.value } : item))} placeholder="Section name" />
                                    <input className={inputClass} value={row.value} onChange={(e) => setDetailRows((rows) => rows.map((item, itemIndex) => itemIndex === index ? { ...item, value: e.target.value } : item))} placeholder="Section details" />
                                    <button type="button" onClick={() => setDetailRows((rows) => {
                                      const nextRows = rows.filter((_, itemIndex) => itemIndex !== index);
                                      return nextRows.length ? nextRows : [{ key: '', value: '' }];
                                    })} className="rounded-lg border border-gray-300 px-3 text-gray-600 hover:bg-gray-100"><X className="h-4 w-4" /></button>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div>
                              <div className="mb-3 flex items-center justify-between">
                                <h4 className="font-semibold text-gray-900">Key Takeaways</h4>
                                <button type="button" onClick={() => setTakeaways((items) => [...items, ''])} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600"><Plus className="h-4 w-4" /> Add Point</button>
                              </div>
                              <div className="space-y-3">
                                {takeaways.map((item, index) => (
                                  <div key={index} className="grid grid-cols-[1fr_auto] gap-3">
                                    <input className={inputClass} value={item} onChange={(e) => setTakeaways((items) => items.map((value, itemIndex) => itemIndex === index ? e.target.value : value))} placeholder={`Point ${index + 1}`} />
                                    <button type="button" onClick={() => setTakeaways((items) => {
                                      const nextItems = items.filter((_, itemIndex) => itemIndex !== index);
                                      return nextItems.length ? nextItems : [''];
                                    })} className="rounded-lg border border-gray-300 px-3 text-gray-600 hover:bg-gray-100"><X className="h-4 w-4" /></button>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <button disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                              <Save className="h-4 w-4" /> Save Archived Details
                            </button>
                          </form>

                        </>
                      )}

                      {(isUpcomingEvent || isArchivedEvent) && (
                        <>
                          <form onSubmit={notifyParticipants} className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
                            <h3 className="flex items-center gap-2 text-lg font-semibold"><Bell className="h-5 w-5" /> Notify Participants</h3>
                            <Field label="Subject *"><input className={inputClass} value={notification.subject} onChange={(e) => setFormValue(setNotification, 'subject', e.target.value)} required /></Field>
                            <Field label="Content *"><textarea className={inputClass} rows={4} value={notification.content} onChange={(e) => setFormValue(setNotification, 'content', e.target.value)} required /></Field>
                            <button disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-5 py-3 font-semibold text-white hover:bg-black"><Mail className="h-4 w-4" /> Send Email</button>
                          </form>

                          <div className="rounded-xl border border-gray-200 bg-white p-5">
                            <div className="mb-4 flex items-center justify-between gap-3">
                              <h3 className="flex items-center gap-2 text-lg font-semibold"><Users className="h-5 w-5" /> Participants</h3>
                              <button onClick={loadParticipants} disabled={participantsLoading} className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 font-semibold text-white hover:bg-black">
                                <RefreshCw className={`h-4 w-4 ${participantsLoading ? 'animate-spin' : ''}`} /> Load
                              </button>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="min-w-full text-left text-sm">
                                <thead className="bg-gray-50 text-gray-600">
                                  <tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Contact</th><th className="px-3 py-2">Occupation</th><th className="px-3 py-2">Reason</th></tr>
                                </thead>
                                <tbody>
                                  {participants.map((participant) => (
                                    <tr key={participant.id} className="border-t border-gray-100">
                                      <td className="px-3 py-2">{participant.name}</td>
                                      <td className="px-3 py-2">{participant.emailId}</td>
                                      <td className="px-3 py-2">{participant.contactNumber}</td>
                                      <td className="px-3 py-2">{participant.occupation}</td>
                                      <td className="px-3 py-2">{participant.reason}{participant.otherReason ? `: ${participant.otherReason}` : ''}</td>
                                    </tr>
                                  ))}
                                  {!participants.length && <tr><td colSpan="5" className="px-3 py-6 text-center text-gray-500">No participants loaded.</td></tr>}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </section>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default CreateEvent;
