import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { ArrowDown, ArrowRight, CalendarDays, CheckCircle2, ChevronLeft, MapPin, Menu, ShieldCheck, X } from 'lucide-react';
import { events, weddingDetails, type WeddingEvent } from './data/events';
import AdminPage from './AdminPage';
import { lookupHousehold, submitHouseholdRsvp, type HouseholdLookup, type LookupSuccess, type RsvpEvent } from './services/rsvpApi';

type Page = 'home' | string | 'rsvp';
type Attendance = 'yes' | 'no' | '';
type GuestResponse = { attendance: Attendance; allergies: string };

function formatEventDate(value: string): string {
  if (!value) return 'Date to be confirmed';
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function toWeddingEvent(event: RsvpEvent): WeddingEvent {
  const existing = events.find((item) => item.id === event.eventId);
  if (existing) {
    return {
      ...existing,
      title: event.name || existing.title,
      date: formatEventDate(event.date) || existing.date,
      description: event.details || existing.description,
    };
  }

  return {
    id: event.eventId,
    eyebrow: 'A special wedding celebration',
    title: event.name,
    date: formatEventDate(event.date),
    time: 'Further details to follow',
    venue: 'Venue details to follow',
    address: [],
    schedule: [],
    description: event.details || 'Further details about this celebration will be shared by the wedding hosts.',
  };
}

function App() {
  return window.location.pathname.startsWith('/admin') ? <AdminPage /> : <GuestApp />;
}

function GuestApp() {
  const [page, setPage] = useState<Page>('rsvp');
  const [menuOpen, setMenuOpen] = useState(false);
  const [verifiedHousehold, setVerifiedHousehold] = useState<HouseholdLookup | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [rsvpDeadline, setRsvpDeadline] = useState<string>(weddingDetails.rsvpDeadline);
  const [responses, setResponses] = useState<Record<string, GuestResponse>>({});
  const navigate = (next: Page) => {
    setPage(next); setMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const visibleEvents = verifiedHousehold
    ? verifiedHousehold.events
        .map(toWeddingEvent)
        .sort((a, b) => Number(a.id === 'reception') - Number(b.id === 'reception'))
    : [];
  const activeEvent = visibleEvents.find((event) => event.id === page);
  return (
    <div className="site-shell">
      <header className="site-header">
        <button className="brand" onClick={() => navigate(verifiedHousehold ? 'home' : 'rsvp')} aria-label="Riya and Guvraj home">
          <img className="brand-logo" src="/images/gr-monogram-transparent.webp" alt="" />
          <span className="brand-caption">RIYA & GUVRAJ</span>
        </button>
        {verifiedHousehold && <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="primary-navigation">
          {menuOpen ? <X /> : <Menu />}
        </button>}
        {verifiedHousehold && <nav id="primary-navigation" className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          <button className={page === 'home' ? 'active' : ''} onClick={() => navigate('home')}>Home</button>
          {visibleEvents.map((event) => <button key={event.id} className={page === event.id ? 'active' : ''} onClick={() => navigate(event.id)}>{event.title}</button>)}
          <button className="nav-rsvp" onClick={() => navigate('rsvp')}>RSVP <ArrowRight size={15} /></button>
        </nav>}
      </header>
      <main>
        {page === 'home' && <HomePage onNavigate={navigate} visibleEvents={visibleEvents} isVerified={Boolean(verifiedHousehold)} />}
        {activeEvent && <EventPage event={activeEvent} onRsvp={() => navigate('rsvp')} />}
        {page === 'rsvp' && <RsvpPage household={verifiedHousehold} sessionToken={sessionToken} deadline={rsvpDeadline} responses={responses} setResponses={setResponses} onHouseholdVerified={(result) => { setVerifiedHousehold(result.household); setSessionToken(result.sessionToken); setRsvpDeadline(result.deadline); const next: Record<string, GuestResponse> = {}; result.household.members.forEach((guest) => { next[guest.id] = { attendance: '', allergies: result.responses.dietary[guest.id] ?? '' }; result.household.events.forEach((event) => { next[`${guest.id}:${event.eventId}`] = { attendance: result.responses.attendance[`${guest.id}:${event.eventId}`] ?? '', allergies: '' }; }); }); setResponses(next); navigate('home'); }} onClearHousehold={() => { setVerifiedHousehold(null); setSessionToken(null); setRsvpDeadline(weddingDetails.rsvpDeadline); setResponses({}); navigate('rsvp'); }} />}
      </main>
      {verifiedHousehold && <footer className="site-footer">
        <img className="footer-logo" src="/images/gr-monogram-transparent.webp" alt="GR" />
        <p>With love, Riya & Guvraj</p><span>{weddingDetails.dateRange}</span>
      </footer>}
    </div>
  );
}

function HomePage({ onNavigate, visibleEvents, isVerified }: { onNavigate: (page: Page) => void; visibleEvents: WeddingEvent[]; isVerified: boolean }) {
  return <>
    <section className="hero"><div className="hero-wash" /><div className="hero-content">
      <p className="eyebrow">TOGETHER WITH OUR FAMILIES</p><img className="hero-monogram-image" src="/images/gr-monogram-transparent.webp" alt="G R" />
      <p className="hero-intro">joyfully invite you to celebrate</p><h1>Riya <i>&</i> Guvraj</h1><div className="gold-rule"><span>✦</span></div>
      <p className="hero-date">{weddingDetails.dateRange}</p><button className="text-link" onClick={() => onNavigate(isVerified && visibleEvents[0] ? visibleEvents[0].id : 'rsvp')}>{isVerified ? 'EXPLORE YOUR CELEBRATIONS' : 'VIEW YOUR INVITATION'} <ArrowDown size={15} /></button>
    </div><div className="hero-side-note">A CELEBRATION OF LOVE · 2027</div></section>
    <section className="welcome-section section-wrap"><p className="eyebrow">A SPECIAL CELEBRATION</p><h2>{isVerified ? 'Your invited celebrations' : 'A celebration made special by you.'}</h2>
      <p className="section-copy">{isVerified ? 'Here are the celebrations included in your household invitation.' : 'Please view your invitation to see the celebrations your household is invited to.'}</p>
      {isVerified && <div className="event-cards">{visibleEvents.map((event, index) => <button className="event-card" key={event.id} onClick={() => onNavigate(event.id)}>
        <span className="card-number">0{index + 1}</span><span className="card-title">{event.title}</span><span className="card-date">{event.date}</span>
        <span className="card-venue"><MapPin size={14} /> {event.venue}</span><span className="card-more">DISCOVER EVENT <ArrowRight size={14} /></span>
      </button>)}</div>}
    </section>
    <section className="rsvp-banner"><p className="eyebrow">WE HOPE YOU CAN JOIN US</p><h2>Kindly let us know</h2>
      <p>Your presence would mean so much to us. Please let us know if you can join us in celebrating.</p>
      <button className="button-gold" onClick={() => onNavigate('rsvp')}>Respond to invitation <ArrowRight size={16} /></button>
    </section>
  </>;
}

function EventPage({ event, onRsvp }: { event: WeddingEvent; onRsvp: () => void }) {
  return <section className="event-detail section-wrap"><p className="eyebrow">{event.eyebrow}</p><h1>{event.title}</h1><div className="gold-rule"><span>✦</span></div>
    <p className="event-date"><CalendarDays size={17} /> {event.date}</p><p className="event-time">{event.time}</p>
    <div className="event-info-grid"><div><p className="eyebrow">THE VENUE</p><h2>{event.venue}</h2>{event.address.map((line) => <p className="address-line" key={line}>{line}</p>)}</div>
      <div><p className="eyebrow">THE CELEBRATION</p><p className="section-copy">{event.description}</p>
        {event.schedule.length > 0 && <div className="schedule">{event.schedule.map((item) => <div className="schedule-row" key={item.time}><strong>{item.time}</strong><span>{item.description}</span></div>)}</div>}
        {event.dressCode && <p className="dress-code">Dress code: <strong>{event.dressCode}</strong></p>}
      </div></div><button className="button-gold" onClick={onRsvp}>RSVP for this celebration <ArrowRight size={16} /></button>
  </section>;
}

function RsvpPage({ household, sessionToken, deadline, responses, setResponses, onHouseholdVerified, onClearHousehold }: { household: HouseholdLookup | null; sessionToken: string | null; deadline: string; responses: Record<string, GuestResponse>; setResponses: Dispatch<SetStateAction<Record<string, GuestResponse>>>; onHouseholdVerified: (result: LookupSuccess) => void; onClearHousehold: () => void }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [rsvpOpen, setRsvpOpen] = useState(true);

  const orderedEvents = household
    ? [...household.events].sort((a, b) => Number(a.eventId === 'reception') - Number(b.eventId === 'reception'))
    : [];

  const lookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitted(false);
    setLoading(true);
    try {
      const result = await lookupHousehold(name, code);
      setRsvpOpen(result.rsvpOpen);
      onHouseholdVerified(result);
    } catch (lookupError) {
      setError(lookupError instanceof Error ? lookupError.message : 'We couldn’t verify those details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const updateResponse = (guestId: string, patch: Partial<GuestResponse>) => {
    setResponses((current) => {
      const existing = current[guestId] ?? { attendance: '' as Attendance, allergies: '' };
      return { ...current, [guestId]: { ...existing, ...patch } };
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!household || !sessionToken || !rsvpOpen || submitting) return;

    const incomplete = household.members.some((guest) =>
      orderedEvents.some((invitedEvent) => !responses[`${guest.id}:${invitedEvent.eventId}`]?.attendance),
    );
    if (incomplete) {
      setError('Please select Yes or No for every event shown for each household member.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const attendance = household.members.flatMap((guest) =>
        orderedEvents.map((invitedEvent) => ({
          guestId: guest.id,
          eventId: invitedEvent.eventId,
          attendance: responses[`${guest.id}:${invitedEvent.eventId}`].attendance as 'yes' | 'no',
        })),
      );
      const dietary = household.members.map((guest) => ({
        guestId: guest.id,
        allergies: (responses[guest.id]?.allergies ?? '').trim(),
      }));

      await submitHouseholdRsvp(sessionToken, attendance, dietary);
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'We could not save your RSVP. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return <section className="rsvp-intro section-wrap">
    <p className="eyebrow">RIYA & GUVRAJ · OCTOBER 2027</p>
    <h1>{household ? 'Your presence would mean so much' : 'Enter your invitation'}</h1><div className="gold-rule"><span>✦</span></div>
    <p className="section-copy">Please enter the full name of a household member and the unique reference code from your invitation to enter the wedding website. You’ll then see the celebrations your household is invited to and can respond to your invitation.</p>
    <div className="rsvp-security-note"><ShieldCheck size={19} /><span>Your invitation details are checked privately. Please keep your household code safe.</span></div>
    {!household && <form className="lookup-form" onSubmit={lookup}>
      <label htmlFor="guest-name">Full name of person registering</label><input id="guest-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Enter full name" required />
      <label htmlFor="household-code">Household reference code</label><input id="household-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" placeholder="Enter household reference code" required />
      <button className="button-gold" type="submit" disabled={loading}>{loading ? 'Checking invitation…' : <>Enter website <ArrowRight size={16} /></>}</button>
    </form>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {household && <>
      <div className="household-heading"><div><p className="eyebrow">INVITATION FOUND</p><h2>Welcome, {household.registrant}</h2><p>{household.members.length} household members included</p></div>
        <button className="back-link" type="button" onClick={() => { onClearHousehold(); setError(''); }}> <ChevronLeft size={16} /> Change details</button></div>
      {!rsvpOpen ? <div className="rsvp-closed"><strong>Online RSVPs have now closed.</strong><span>Please contact the wedding hosts if you need to make a change.</span></div> : submitted ? <div className="rsvp-success">
          <CheckCircle2 size={34} />
          <h2>Thank you for responding</h2>
          <p>Your household RSVP has been saved successfully. You can return using the same invitation details to review or amend your responses before the deadline.</p>
          <button className="button-gold" type="button" onClick={() => setSubmitted(false)}>Review responses</button>
        </div> : <form className="responses-form" onSubmit={submit}>
          {household.members.map((guest) => <article className="guest-response-card" key={guest.id}>
            <h3>{guest.name}</h3>
            {orderedEvents.map((invitedEvent) => {
              const key = `${guest.id}:${invitedEvent.eventId}`;
              const response = responses[key] ?? { attendance: '', allergies: '' };
              const localEvent = events.find((item) => item.id === invitedEvent.eventId);
              return <div className="guest-event-response" key={invitedEvent.eventId}>
                <div className="response-event-title"><strong>{invitedEvent.name}</strong><span>{localEvent?.date ?? formatEventDate(invitedEvent.date)}</span></div>
                <fieldset><legend>Will {guest.name.split(' ')[0]} be attending?</legend>
                  <label className={response.attendance === 'yes' ? 'choice selected' : 'choice'}><input type="radio" name={key} value="yes" checked={response.attendance === 'yes'} onChange={() => setResponses((current) => ({ ...current, [key]: { ...response, attendance: 'yes' } }))} required /> Yes</label>
                  <label className={response.attendance === 'no' ? 'choice selected' : 'choice'}><input type="radio" name={key} value="no" checked={response.attendance === 'no'} onChange={() => setResponses((current) => ({ ...current, [key]: { ...response, attendance: 'no' } }))} /> No</label>
                </fieldset>
              </div>;
            })}
            <label className="allergy-label" htmlFor={`allergy-${guest.id}`}>Allergies or dietary requirements <span>(optional)</span></label>
            <textarea id={`allergy-${guest.id}`} rows={2} value={responses[guest.id]?.allergies ?? ''} onChange={(e) => updateResponse(guest.id, { allergies: e.target.value })} placeholder="Please tell us about any allergies or dietary requirements." />
          </article>)}
          {error && <p className="form-error" role="alert">{error}</p>}
          <p className="form-hint">You can return using the same name and household code to amend your response before 1 September 2027.</p>
          <button className="button-gold submit-rsvp" type="submit" disabled={submitting}>{submitting ? 'Saving your RSVP…' : <>Submit household RSVP <ArrowRight size={16} /></>}</button>
        </form>}
    </>}
    {household && <div className="rsvp-notice"><CalendarDays size={20} /><div><strong>Kindly respond by {new Date(`${deadline}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong><span>This is a provisional date and may be updated by the hosts.</span></div></div>}
    <p className="demo-disclaimer">Invitation details are checked against the private guest list. Your responses are handled securely.</p>
  </section>;
}
export default App;
