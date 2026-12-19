import { useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { ArrowDown, ArrowRight, CalendarDays, CheckCircle2, ChevronLeft, MapPin, Menu, ShieldCheck, X } from 'lucide-react';
import { events, weddingDetails, type WeddingEvent } from './data/events';

type Page = 'home' | WeddingEvent['id'] | 'rsvp';
type Attendance = 'yes' | 'no' | '';
type GuestResponse = { attendance: Attendance; allergies: string };

type Guest = { id: string; name: string };
type Household = { code: string; members: Guest[]; registrant: string; invitedEvents: WeddingEvent['id'][] };

const demoHouseholds: Household[] = [
  { code: 'DEMO-2027', registrant: 'Amelia Shah', invitedEvents: ['jaggo', 'anand-karaj', 'reception'], members: [
    { id: 'g1', name: 'Amelia Shah' },
    { id: 'g2', name: 'Dev Shah' },
    { id: 'g3', name: 'Mira Shah' },
  ] },
  { code: 'SAMPLE-82', registrant: 'Oliver Patel', invitedEvents: ['jaggo', 'reception'], members: [
    { id: 'g4', name: 'Oliver Patel' },
    { id: 'g5', name: 'Sofia Patel' },
  ] },
  { code: 'TEST-4491', registrant: 'Priya Singh', invitedEvents: ['anand-karaj'], members: [
    { id: 'g6', name: 'Priya Singh' },
    { id: 'g7', name: 'Arjun Singh' },
  ] },
];

function App() {
  const [page, setPage] = useState<Page>('rsvp');
  const [menuOpen, setMenuOpen] = useState(false);
  const [verifiedHousehold, setVerifiedHousehold] = useState<Household | null>(null);
  const [responses, setResponses] = useState<Record<string, GuestResponse>>({});
  const navigate = (next: Page) => {
    setPage(next); setMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const visibleEvents = verifiedHousehold ? events.filter((event) => verifiedHousehold.invitedEvents.includes(event.id)) : [];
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
          {visibleEvents.map((event) => <button key={event.id} className={page === event.id ? 'active' : ''} onClick={() => navigate(event.id)}>{event.id === 'anand-karaj' ? 'Anand Karaj' : event.id === 'reception' ? 'Reception' : 'Jaggo'}</button>)}
          <button className="nav-rsvp" onClick={() => navigate('rsvp')}>RSVP <ArrowRight size={15} /></button>
        </nav>}
      </header>
      <main>
        {page === 'home' && <HomePage onNavigate={navigate} visibleEvents={visibleEvents} isVerified={Boolean(verifiedHousehold)} />}
        {activeEvent && <EventPage event={activeEvent} onRsvp={() => navigate('rsvp')} />}
        {page === 'rsvp' && <RsvpPage household={verifiedHousehold} responses={responses} setResponses={setResponses} onHouseholdVerified={(household) => { setVerifiedHousehold(household); navigate('home'); }} onClearHousehold={() => { setVerifiedHousehold(null); setResponses({}); navigate('rsvp'); }} />}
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

function RsvpPage({ household, responses, setResponses, onHouseholdVerified, onClearHousehold }: { household: Household | null; responses: Record<string, GuestResponse>; setResponses: Dispatch<SetStateAction<Record<string, GuestResponse>>>; onHouseholdVerified: (household: Household | null) => void; onClearHousehold: () => void }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const deadline = new Date(`${weddingDetails.rsvpDeadline}T23:59:59`);
  const isClosed = Date.now() > deadline.getTime();

  const lookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSubmitted(false);
    const cleanName = name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
    const cleanCode = code.trim().toUpperCase();
    const match = demoHouseholds.find((item) => item.code === cleanCode && item.members.some((member) => member.name.toLocaleLowerCase() === cleanName));
    if (!match) { setError('We couldn’t verify those details. Please check the full name and household reference code on your invitation and try again.'); return; }
    onHouseholdVerified(match);
    setResponses((current) => {
      const next = { ...current };
      match.members.forEach((member) => { next[member.id] ??= { attendance: '', allergies: '' }; });
      return next;
    });
  };

  const updateResponse = (guestId: string, patch: Partial<GuestResponse>) => {
    setResponses((current) => {
      const existing = current[guestId] ?? { attendance: '' as Attendance, allergies: '' };
      return { ...current, [guestId]: { ...existing, ...patch } };
    });
  };

  const invitedEvents = useMemo(() => events.filter((event) => household?.invitedEvents.includes(event.id)), [household]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!household || isClosed) return;
    const incomplete = household.members.some((guest) => household.invitedEvents.some((eventId) => !responses[`${guest.id}:${eventId}`]?.attendance));
    if (incomplete) { setError('Please select Yes or No for every event shown for each household member.'); return; }
    setError('');
    setSubmitted(true);
  };

  return <section className="rsvp-intro section-wrap">
    <p className="eyebrow">RIYA & GUVRAJ · OCTOBER 2027</p>
    <h1>{household ? 'Your presence would mean so much' : 'Enter your invitation'}</h1><div className="gold-rule"><span>✦</span></div>
    <p className="section-copy">Please enter the full name of a household member and the unique reference code from your invitation to enter the wedding website. You’ll then see the celebrations your household is invited to and can respond to your invitation.</p>
    <div className="rsvp-security-note"><ShieldCheck size={19} /><span>Your invitation details are checked privately. Please keep your household code safe.</span></div>
    {isClosed && household ? <div className="rsvp-closed"><strong>Online RSVPs have now closed.</strong><span>Please contact the wedding hosts if you need to make a change.</span></div> : <>
      {!household && <form className="lookup-form" onSubmit={lookup}>
        <label htmlFor="guest-name">Full name of person registering</label><input id="guest-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Enter full name" required />
        <label htmlFor="household-code">Household reference code</label><input id="household-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" placeholder="e.g. DEMO-2027" required />
        <button className="button-gold" type="submit">Enter website <ArrowRight size={16} /></button>
        <p className="form-hint">For this preview, use one of the sample name and code combinations in the development notes.</p>
      </form>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {household && <>
        <div className="household-heading"><div><p className="eyebrow">INVITATION FOUND</p><h2>Welcome, {household.registrant}</h2><p>{household.members.length} household members included</p></div>
          <button className="back-link" type="button" onClick={() => { onClearHousehold(); setSubmitted(false); setError(''); }}> <ChevronLeft size={16} /> Change details</button></div>
        {submitted ? <div className="rsvp-success"><CheckCircle2 size={34} /><h2>Thank you for responding</h2><p>Your sample responses have been recorded on this preview screen. No information has been sent or saved.</p><button className="button-gold" type="button" onClick={() => setSubmitted(false)}>Review responses</button></div> :
          <form className="responses-form" onSubmit={submit}>
            {household.members.map((guest) => <article className="guest-response-card" key={guest.id}>
              <h3>{guest.name}</h3>
              {invitedEvents.map((event) => {
                const key = `${guest.id}:${event.id}`; const response = responses[key] ?? { attendance: '', allergies: '' };
                return <div className="guest-event-response" key={event.id}>
                  <div className="response-event-title"><strong>{event.title}</strong><span>{event.date}</span></div>
                  <fieldset><legend>Will {guest.name.split(' ')[0]} be attending?</legend>
                    <label className={response.attendance === 'yes' ? 'choice selected' : 'choice'}><input type="radio" name={key} value="yes" checked={response.attendance === 'yes'} onChange={() => updateResponse(key, { attendance: 'yes' })} required /> Yes</label>
                    <label className={response.attendance === 'no' ? 'choice selected' : 'choice'}><input type="radio" name={key} value="no" checked={response.attendance === 'no'} onChange={() => updateResponse(key, { attendance: 'no' })} /> No</label>
                  </fieldset>

                </div>;
              })}
              <label className="allergy-label" htmlFor={`allergy-${guest.id}`}>Allergies or dietary requirements <span>(optional)</span></label>
              <textarea id={`allergy-${guest.id}`} rows={2} value={responses[guest.id]?.allergies ?? ''} onChange={(e) => updateResponse(guest.id, { allergies: e.target.value })} placeholder="Please tell us about any allergies or dietary requirements." />
            </article>)}
            {error && <p className="form-error" role="alert">{error}</p>}
            <p className="form-hint">You can return using the same name and household code to amend your response before 1 September 2027.</p>
            <button className="button-gold submit-rsvp" type="submit">Submit household RSVP <ArrowRight size={16} /></button>
          </form>}
      </>}
    </>}
    {household && <div className="rsvp-notice"><CalendarDays size={20} /><div><strong>Kindly respond by 1 September 2027</strong><span>This is a provisional date and may be updated by the hosts.</span></div></div>}
    <p className="demo-disclaimer">Preview only · Sample guest records · Responses are not saved or sent.</p>
  </section>;
}

export default App;
