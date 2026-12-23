import { useEffect, useState } from 'react';
import { CalendarDays, ClipboardList, Users, UserRound, RefreshCw, ShieldCheck, ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Save, X } from 'lucide-react';
import './admin.css';

type Household = {
  householdId: string;
  guestListSide: 'bride' | 'groom';
  members: Array<{ guestId: string; fullName: string }>;
  invitedEvents: Array<{ eventId: string; name: string; date: string }>;
};
type AdminEvent = { eventId: string; name: string; date: string; hostSide: 'bride' | 'groom' | 'both' };
type HouseholdDraft = { householdId: string; guestListSide: 'bride' | 'groom'; members: Array<{ guestId: string; fullName: string }>; eventIds: string[] };

type Overview = {
  households: number;
  brideHouseholds: number;
  groomHouseholds: number;
  guests: number;
  activeEvents: number;
  expectedResponses: number;
  submittedResponses: number;
  outstandingResponses: number;
  rsvpEnabled: boolean;
  deadline: string;
  eventOverview: Array<{ eventId: string; guestListSide: 'bride' | 'groom'; name: string; date: string; invitedHouseholds: number; invitedGuests: number; submittedResponses: number; outstandingResponses: number; attending: number; notAttending: number }>;
};

export default function AdminPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [isMockData, setIsMockData] = useState(false);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [activeEvents, setActiveEvents] = useState<AdminEvent[]>([]);
  const [editingHouseholdId, setEditingHouseholdId] = useState<string | null>(null);
  const [householdDraft, setHouseholdDraft] = useState<HouseholdDraft | null>(null);
  const [savingHousehold, setSavingHousehold] = useState(false);
  const [householdSaveError, setHouseholdSaveError] = useState('');
  const [householdSaveMessage, setHouseholdSaveMessage] = useState('');
  const [householdsLoading, setHouseholdsLoading] = useState(true);
  const [householdsError, setHouseholdsError] = useState('');
  const [householdSearch, setHouseholdSearch] = useState('');
  const [householdSide, setHouseholdSide] = useState<'all' | 'bride' | 'groom'>('all');
  const [householdPage, setHouseholdPage] = useState(1);
  const [expandedHousehold, setExpandedHousehold] = useState<string | null>(null);
  const householdsPerPage = 10;

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        credentials: 'same-origin',
      });
      const result = await response.json() as { ok?: boolean; error?: string; overview?: Overview; mock?: boolean };
      if (!response.ok || !result.ok || !result.overview) {
        throw new Error(result.error || 'Unable to load the admin overview.');
      }
      setOverview(result.overview);
      setIsMockData(result.mock === true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load the admin overview.');
    } finally {
      setLoading(false);
    }
  };

const loadHouseholds = async () => {
    setHouseholdsLoading(true);
    setHouseholdsError('');
    try {
      const response = await fetch('/api/admin/households', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      const result = await response.json() as { ok?: boolean; error?: string; households?: Household[]; activeEvents?: AdminEvent[]; mock?: boolean };
      if (!response.ok || !result.ok || !Array.isArray(result.households)) {
        throw new Error(result.error || 'Unable to load households.');
      }
      setHouseholds(result.households);
      setActiveEvents(Array.isArray(result.activeEvents) ? result.activeEvents : []);
      if (result.mock) setIsMockData(true);
    } catch (loadError) {
      setHouseholdsError(loadError instanceof Error ? loadError.message : 'Unable to load households.');
    } finally {
      setHouseholdsLoading(false);
    }
  };

  useEffect(() => { void loadOverview(); void loadHouseholds(); }, []);

  const startHouseholdEdit = (household: Household) => {
    setHouseholdSaveError('');
    setHouseholdSaveMessage('');
    setEditingHouseholdId(household.householdId);
    setHouseholdDraft({ householdId: household.householdId, guestListSide: household.guestListSide, members: household.members.map((member) => ({ ...member })), eventIds: household.invitedEvents.map((event) => event.eventId) });
  };

  const saveHousehold = async () => {
    if (!householdDraft) return;
    setSavingHousehold(true);
    setHouseholdSaveError('');
    setHouseholdSaveMessage('');
    try {
      if (isMockData) {
        const updated: Household = {
          householdId: householdDraft.householdId,
          guestListSide: householdDraft.guestListSide,
          members: householdDraft.members.map((member, index) => ({ guestId: member.guestId || 'LOCAL-NEW-' + Date.now() + '-' + index, fullName: member.fullName.trim() })),
          invitedEvents: activeEvents.filter((event) => householdDraft.eventIds.includes(event.eventId)),
        };
        setHouseholds((current) => current.map((item) => item.householdId === updated.householdId ? updated : item));
      } else {
        const response = await fetch('/api/admin/household', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(householdDraft) });
        const result = await response.json() as { ok?: boolean; error?: string; households?: Household[] };
        if (!response.ok || !result.ok) throw new Error(result.error || 'Unable to save household changes.');
        if (Array.isArray(result.households)) setHouseholds(result.households);
        else await loadHouseholds();
      }
      setHouseholdSaveMessage(isMockData ? 'Local preview only — changes have not been saved to Google Sheets.' : 'Household changes saved.');
      setEditingHouseholdId(null);
      setHouseholdDraft(null);
      setExpandedHousehold(householdDraft.householdId);
    } catch (saveError) {
      setHouseholdSaveError(saveError instanceof Error ? saveError.message : 'Unable to save household changes.');
    } finally {
      setSavingHousehold(false);
    }
  };


  const formatDate = (value: string) => value
    ? new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'Date to be confirmed';

  const deadline = overview?.deadline
    ? new Date(`${overview.deadline}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'Not configured';

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">RIYA & GUVRAJ · OCTOBER 2027</p>
          <h1>Wedding RSVP Admin</h1>
          <p>Private host dashboard</p>
        </div>
        <div className="admin-secure"><ShieldCheck size={17} /> Secure access</div>
      </header>

      {isMockData && <div className="admin-message" role="status">Local preview · illustrative sample figures only · no guest workbook connected</div>}
      {loading && <div className="admin-message">Loading the wedding overview…</div>}
      {error && <div className="admin-error" role="alert">{error}</div>}

      {overview && <>
        <section className="admin-stat-grid" aria-label="Wedding overview">
          <article className="admin-stat"><Users /><strong>{overview.households}</strong><span>Households</span><small>{overview.brideHouseholds} bride · {overview.groomHouseholds} groom</small></article>
          <article className="admin-stat"><UserRound /><strong>{overview.guests}</strong><span>Guests</span><small>Across both guest lists</small></article>
          <article className="admin-stat"><CalendarDays /><strong>{overview.activeEvents}</strong><span>Active events</span><small>Configured in the workbook</small></article>
          <article className="admin-stat"><ClipboardList /><strong>{overview.submittedResponses} / {overview.expectedResponses}</strong><span>Attendance responses</span><small>{overview.outstandingResponses} outstanding</small></article>
        </section>

        <section className="admin-events">
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">EVENT OVERVIEW</p>
              <h2>RSVP progress by event</h2>
              <p>Attendance responses across each invited guest list.</p>
            </div>
          </div>
          <div className="admin-side-columns">
            {([
              { side: 'bride' as const, title: "Riya's guest list", subtitle: 'Bride', events: overview.eventOverview.filter((event) => event.guestListSide === 'bride') },
              { side: 'groom' as const, title: "Guvraj's guest list", subtitle: 'Groom', events: overview.eventOverview
                .filter((event) => event.guestListSide === 'groom')
                .sort((a, b) => {
                  const sharedEventIds = new Set(['anand-karaj', 'reception']);
                  return Number(sharedEventIds.has(a.eventId)) - Number(sharedEventIds.has(b.eventId));
                }) },
            ]).map((group) => (
              <div className={`admin-side-column admin-side-${group.side}`} key={group.side}>
                <div className="admin-side-heading">
                  <h3>{group.title}</h3>
                  <span>{group.subtitle}</span>
                </div>
                <div className="admin-event-list">
                  {group.events.map((event) => {
                    const progress = event.invitedGuests > 0
                      ? Math.round((event.submittedResponses / event.invitedGuests) * 100)
                      : 0;
                    return (
                      <article className="admin-event" key={`${event.eventId}-${event.guestListSide}`}>
                        <div className="admin-event-top">
                          <div>
                            <h4>{event.name}</h4>
                            <p>{formatDate(event.date)}</p>
                          </div>
                          <strong>{event.submittedResponses} / {event.invitedGuests}</strong>
                        </div>
                        <div className="admin-progress-track" role="progressbar" aria-label={`Response progress for ${event.name}, ${group.subtitle.toLowerCase()} guest list`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                          <span style={{ width: `${progress}%` }} />
                        </div>
                        <div className="admin-event-meta">
                          <span>{progress}% responded</span>
                          <span>{event.outstandingResponses} outstanding</span>
                        </div>
                        <div className="admin-event-breakdown">
                          <span><strong>{event.attending}</strong> attending</span>
                          <span><strong>{event.notAttending}</strong> unable to attend</span>
                          <span><strong>{event.invitedHouseholds}</strong> households invited</span>
                        </div>
                      </article>
                    );
                  })}
                  {group.events.length === 0 && <p className="admin-empty-events">No events assigned to this guest list yet.</p>}
                </div>
              </div>
            ))}
          </div>
        </section>



        <section className="admin-households">
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">HOUSEHOLD MANAGEMENT</p>
              <h2>Guest households</h2>
              <p>Search households, review their members and check their event invitations.</p>
            </div>
          </div>
          {(() => {
            const term = householdSearch.trim().toLowerCase();
            const filteredHouseholds = households.filter((household) => {
              const sideMatch = householdSide === 'all' || household.guestListSide === householdSide;
              const searchMatch = !term
                || household.members.some((member) => member.fullName.toLowerCase().includes(term))
                || household.householdId.toLowerCase().includes(term);
              return sideMatch && searchMatch;
            });
            const pageCount = Math.max(1, Math.ceil(filteredHouseholds.length / householdsPerPage));
            const safePage = Math.min(householdPage, pageCount);
            const pageHouseholds = filteredHouseholds.slice((safePage - 1) * householdsPerPage, safePage * householdsPerPage);
            return <>
              <div className="admin-household-tools">
                <label className="admin-search-label">
                  <span>Search households or guests</span>
                  <input type="search" value={householdSearch} onChange={(event) => { setHouseholdSearch(event.target.value); setHouseholdPage(1); setExpandedHousehold(null); }} placeholder="Enter a name…" />
                </label>
                <label className="admin-filter-label">
                  <span>Guest list</span>
                  <select value={householdSide} onChange={(event) => { setHouseholdSide(event.target.value as 'all' | 'bride' | 'groom'); setHouseholdPage(1); setExpandedHousehold(null); }}>
                    <option value="all">Both guest lists</option>
                    <option value="bride">Riya's guests</option>
                    <option value="groom">Guvraj's guests</option>
                  </select>
                </label>
                <span className="admin-household-count">{filteredHouseholds.length} households</span>
              </div>
              {householdsLoading && <div className="admin-message">Loading households…</div>}
              {householdsError && <div className="admin-error" role="alert">{householdsError}</div>}
              {!householdsLoading && !householdsError && <>
                <div className="admin-household-list">
                  {pageHouseholds.map((household) => {
                    const expanded = expandedHousehold === household.householdId;
                    return (
                      <article className={`admin-household-row${expanded ? ' is-expanded' : ''}`} key={household.householdId}>
                        <button className="admin-household-toggle" type="button" aria-expanded={expanded} onClick={() => setExpandedHousehold(expanded ? null : household.householdId)}>
                          <span className="admin-household-main">
                            <span className={'admin-household-side is-' + household.guestListSide}>{household.guestListSide === 'bride' ? "Riya's guest list" : "Guvraj's guest list"}</span>
                            <strong>{household.members[0]?.fullName || 'Unnamed household'}</strong>
                            <small>{household.householdId}</small>
                          </span>
                          <span className="admin-household-summary">{household.members.length} {household.members.length === 1 ? 'guest' : 'guests'} · {household.invitedEvents.length} {household.invitedEvents.length === 1 ? 'event' : 'events'}</span>
                          <ChevronDown className={expanded ? 'is-rotated' : ''} size={18} />
                        </button>
                        {expanded && <div className="admin-household-expanded">
                          <div className="admin-household-detail">
                            <h4>Household members</h4>
                            <ul>{household.members.map((member) => <li key={member.guestId}>{member.fullName}</li>)}</ul>
                          </div>
                          <div className="admin-household-detail">
                            <h4>Invited events ({household.invitedEvents.length})</h4>
                            <div className="admin-invited-events">
                              {household.invitedEvents.map((event) => <span key={event.eventId}>{event.name}</span>)}
                              {household.invitedEvents.length === 0 && <span>No event invitations assigned</span>}
                            </div>

                          </div>
                          {editingHouseholdId === household.householdId && householdDraft ? (
                            <div className="admin-household-editor">
                              <h4>Edit household</h4>
                              <label>Guest list
                                <select value={householdDraft.guestListSide} onChange={(event) => {
                                  const nextSide = event.target.value as 'bride' | 'groom';
                                  setHouseholdDraft({
                                    ...householdDraft,
                                    guestListSide: nextSide,
                                    eventIds: householdDraft.eventIds.filter((eventId) => {
                                      const selectedEvent = activeEvents.find((item) => item.eventId === eventId);
                                      return selectedEvent && (selectedEvent.hostSide === 'both' || selectedEvent.hostSide === nextSide);
                                    }),
                                  });
                                }}>
                                  <option value="bride">Riya's guest list</option><option value="groom">Guvraj's guest list</option>
                                </select>
                              </label>
                              <div className="admin-editor-members"><strong>Household members</strong>
                                {householdDraft.members.map((member, index) => (
                                  <div className="admin-editor-member" key={member.guestId || 'new-' + index}>
                                    <input aria-label="Guest name" value={member.fullName} maxLength={120} onChange={(event) => setHouseholdDraft({ ...householdDraft, members: householdDraft.members.map((item, i) => i === index ? { ...item, fullName: event.target.value } : item) })} />
                                    <button type="button" aria-label="Remove guest" disabled={householdDraft.members.length <= 1} onClick={() => setHouseholdDraft({ ...householdDraft, members: householdDraft.members.filter((_, i) => i !== index) })}><Trash2 size={15} /></button>
                                  </div>
                                ))}
                                <button className="admin-editor-add" type="button" onClick={() => setHouseholdDraft({ ...householdDraft, members: [...householdDraft.members, { guestId: '', fullName: '' }] })}><Plus size={15} /> Add guest</button>
                              </div>
                              <div className="admin-editor-events"><strong>Invited events</strong>
                                {activeEvents.map((event) => {
                                  const eligible = event.hostSide === 'both' || event.hostSide === householdDraft.guestListSide;
                                  return <label key={event.eventId}><input type="checkbox" checked={householdDraft.eventIds.includes(event.eventId)} disabled={!eligible} onChange={(change) => setHouseholdDraft({ ...householdDraft, eventIds: change.target.checked ? [...householdDraft.eventIds, event.eventId] : householdDraft.eventIds.filter((id) => id !== event.eventId) })} /><span>{event.name}</span></label>;
                                })}
                              </div>
                              {householdSaveError && <p className="admin-error" role="alert">{householdSaveError}</p>}
                              <div className="admin-editor-actions">
                                <button type="button" onClick={() => { setEditingHouseholdId(null); setHouseholdDraft(null); }} disabled={savingHousehold}><X size={15} /> Cancel</button>
                                <button type="button" onClick={() => void saveHousehold()} disabled={savingHousehold || householdDraft.members.some((member) => member.fullName.trim().length < 2)}><Save size={15} /> {savingHousehold ? 'Saving…' : 'Save changes'}</button>
                              </div>
                            </div>
                          ) : <button className="admin-edit-household" type="button" onClick={() => startHouseholdEdit(household)}><Pencil size={14} /> Edit household</button>}
                        </div>}
                      </article>
                    );
                  })}
                  {filteredHouseholds.length === 0 && <p className="admin-empty-events">No households match your search.</p>}
                </div>
                {filteredHouseholds.length > 0 && <nav className="admin-pagination" aria-label="Household pages">
                  <span>Showing {(safePage - 1) * householdsPerPage + 1}–{Math.min(safePage * householdsPerPage, filteredHouseholds.length)} of {filteredHouseholds.length} households</span>
                  <div>
                    <button type="button" onClick={() => { setHouseholdPage(Math.max(1, safePage - 1)); setExpandedHousehold(null); }} disabled={safePage === 1}><ChevronLeft size={15} /> Previous</button>
                    <strong>Page {safePage} of {pageCount}</strong>
                    <button type="button" onClick={() => { setHouseholdPage(Math.min(pageCount, safePage + 1)); setExpandedHousehold(null); }} disabled={safePage === pageCount}>Next <ChevronRight size={15} /></button>
                  </div>
                </nav>}
              </>}
            </>;
          })()}
          {householdSaveMessage && <p className="admin-message" role="status">{householdSaveMessage}</p>}
          <button className="admin-refresh admin-household-refresh" type="button" onClick={() => { setHouseholdPage(1); void loadHouseholds(); }} disabled={householdsLoading}>
            <RefreshCw size={15} /> Refresh households
          </button>
        </section>

        <section className="admin-panel">
          <div>
            <p className="admin-eyebrow">RSVP SETTINGS</p>
            <h2>Response deadline</h2>
            <p>{deadline}</p>
          </div>
          <span className={overview.rsvpEnabled ? 'admin-status is-open' : 'admin-status is-closed'}>
            {overview.rsvpEnabled ? 'RSVPs enabled' : 'RSVPs disabled'}
          </span>
        </section>

        <section className="admin-panel admin-coming">
          <div>
            <p className="admin-eyebrow">NEXT FEATURES</p>
            <h2>Guest and response management</h2>
            <p>Guest response review, dietary reports and direct RSVP corrections will be added in the next stages.</p>
          </div>
        </section>
        <button className="admin-refresh" type="button" onClick={() => void loadOverview()} disabled={loading}>
          <RefreshCw size={15} /> Refresh overview
        </button>
      </>}
    </main>
  );
}
