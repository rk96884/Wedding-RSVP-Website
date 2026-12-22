import { useEffect, useState } from 'react';
import { CalendarDays, ClipboardList, Users, UserRound, RefreshCw, ShieldCheck } from 'lucide-react';
import './admin.css';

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

  useEffect(() => { void loadOverview(); }, []);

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
              { side: 'groom' as const, title: "Guvraj's guest list", subtitle: 'Groom', events: overview.eventOverview.filter((event) => event.guestListSide === 'groom') },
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
            <p>Household search, guest list editing, event assignments, dietary reports and host corrections will be added in the next stages.</p>
          </div>
        </section>
        <button className="admin-refresh" type="button" onClick={() => void loadOverview()} disabled={loading}>
          <RefreshCw size={15} /> Refresh overview
        </button>
      </>}
    </main>
  );
}
