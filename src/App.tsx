import { useState } from 'react';
import { ArrowDown, ArrowRight, CalendarDays, MapPin, Menu, X } from 'lucide-react';
import { events, weddingDetails, type WeddingEvent } from './data/events';

type Page = 'home' | WeddingEvent['id'] | 'rsvp';

function App() {
  const [page, setPage] = useState<Page>('home');
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (next: Page) => {
    setPage(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeEvent = events.find((event) => event.id === page);

  return (
    <div className="site-shell">
      <header className="site-header">
        <button className="brand" onClick={() => navigate('home')} aria-label="Riya and Guvraj home">
          <img className="brand-logo" src="/images/gr-monogram-transparent.webp" alt="" />
          <span className="brand-caption">RIYA & GUVRAJ</span>
        </button>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="primary-navigation">
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav id="primary-navigation" className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          <button className={page === 'home' ? 'active' : ''} onClick={() => navigate('home')}>Home</button>
          {events.map((event) => (
            <button key={event.id} className={page === event.id ? 'active' : ''} onClick={() => navigate(event.id)}>
              {event.id === 'anand-karaj' ? 'Anand Karaj' : event.id === 'reception' ? 'Reception' : 'Jaggo'}
            </button>
          ))}
          <button className="nav-rsvp" onClick={() => navigate('rsvp')}>RSVP <ArrowRight size={15} /></button>
        </nav>
      </header>

      <main>
        {page === 'home' && <HomePage onNavigate={navigate} />}
        {activeEvent && <EventPage event={activeEvent} onRsvp={() => navigate('rsvp')} />}
        {page === 'rsvp' && <RsvpIntro />}
      </main>

      <footer className="site-footer">
        <img className="footer-logo" src="/images/gr-monogram-transparent.webp" alt="GR" />
        <p>With love, Riya & Guvraj</p>
        <span>{weddingDetails.dateRange}</span>
      </footer>
    </div>
  );
}

function HomePage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <>
      <section className="hero">
        <div className="hero-wash" />
        <div className="hero-content">
          <p className="eyebrow">TOGETHER WITH OUR FAMILIES</p>
          <img className="hero-monogram-image" src="/images/gr-monogram-transparent.webp" alt="G R" />
          <p className="hero-intro">joyfully invite you to celebrate</p>
          <h1>Riya <i>&</i> Guvraj</h1>
          <div className="gold-rule"><span>✦</span></div>
          <p className="hero-date">{weddingDetails.dateRange}</p>
          <button className="text-link" onClick={() => onNavigate('jaggo')}>EXPLORE THE CELEBRATIONS <ArrowDown size={15} /></button>
        </div>
        <div className="hero-side-note">A CELEBRATION OF LOVE · 2027</div>
      </section>

      <section className="welcome-section section-wrap">
        <p className="eyebrow">A SPECIAL CELEBRATION</p>
        <h2>Three days. One beautiful beginning.</h2>
        <p className="section-copy">We are delighted to invite you to share in the celebrations as our families come together for this very special occasion.</p>
        <div className="event-cards">
          {events.map((event, index) => (
            <button className="event-card" key={event.id} onClick={() => onNavigate(event.id)}>
              <span className="card-number">0{index + 1}</span>
              <span className="card-title">{event.title}</span>
              <span className="card-date">{event.date}</span>
              <span className="card-venue"><MapPin size={14} /> {event.venue}</span>
              <span className="card-more">DISCOVER EVENT <ArrowRight size={14} /></span>
            </button>
          ))}
        </div>
      </section>

      <section className="rsvp-banner">
        <p className="eyebrow">WE HOPE YOU CAN JOIN US</p>
        <h2>Kindly let us know</h2>
        <p>Your presence would mean so much to us. Please let us know if you can join us in celebrating.</p>
        <button className="button-gold" onClick={() => onNavigate('rsvp')}>Respond to invitation <ArrowRight size={16} /></button>
      </section>
    </>
  );
}

function EventPage({ event, onRsvp }: { event: WeddingEvent; onRsvp: () => void }) {
  return (
    <section className="event-detail section-wrap">
      <p className="eyebrow">{event.eyebrow}</p>
      <h1>{event.title}</h1>
      <div className="gold-rule"><span>✦</span></div>
      <p className="event-date"><CalendarDays size={17} /> {event.date}</p>
      <p className="event-time">{event.time}</p>
      <div className="event-info-grid">
        <div>
          <p className="eyebrow">THE VENUE</p>
          <h2>{event.venue}</h2>
          {event.address.map((line) => <p className="address-line" key={line}>{line}</p>)}
        </div>
        <div>
          <p className="eyebrow">THE CELEBRATION</p>
          <p className="section-copy">{event.description}</p>
          {event.schedule.length > 0 && (
            <div className="schedule">
              {event.schedule.map((item) => (
                <div className="schedule-row" key={item.time}>
                  <strong>{item.time}</strong><span>{item.description}</span>
                </div>
              ))}
            </div>
          )}
          {event.dressCode && <p className="dress-code">Dress code: <strong>{event.dressCode}</strong></p>}
        </div>
      </div>
      <button className="button-gold" onClick={onRsvp}>RSVP for this celebration <ArrowRight size={16} /></button>
    </section>
  );
}

function RsvpIntro() {
  return (
    <section className="rsvp-intro section-wrap">
      <p className="eyebrow">RIYA & GUVRAJ · OCTOBER 2027</p>
      <h1>Your presence would mean so much</h1>
      <div className="gold-rule"><span>✦</span></div>
      <p className="section-copy">Please use the details on your invitation to find your guest record. You will be able to respond for yourself or for the members of your household included in the invitation.</p>
      <div className="rsvp-notice">
        <CalendarDays size={20} />
        <div><strong>Kindly respond by 1 September 2027</strong><span>This is a provisional date and may be updated.</span></div>
      </div>
      <p className="coming-soon">Online RSVP will be available soon.</p>
    </section>
  );
}

export default App;