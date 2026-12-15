export type WeddingEvent = {
  id: 'jaggo' | 'anand-karaj' | 'reception';
  eyebrow: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  address: string[];
  schedule: { time: string; description: string }[];
  description: string;
  dressCode?: string;
};

export const events: WeddingEvent[] = [
  {
    id: 'jaggo',
    eyebrow: 'An evening of dinner, dance & music',
    title: 'Riya’s Jaggo',
    date: 'Saturday 16 October 2027',
    time: '7pm onwards',
    venue: 'Riverside Venue',
    address: ['1a Bath Road', 'Hounslow', 'TW6 2AA'],
    schedule: [],
    description: 'We would love you to join us for an evening of celebration, music and dancing.',
  },
  {
    id: 'anand-karaj',
    eyebrow: 'The Sikh wedding ceremony',
    title: 'Anand Karaj',
    date: 'Friday 22 October 2027',
    time: '9am onwards',
    venue: 'Gurdwara Sri Guru Singh Sabha',
    address: ['Guru Nanak Road', 'Southall', 'UB2 4NP'],
    schedule: [
      { time: '9.00 am', description: 'Departure of Barat' },
      { time: '9.30 am', description: 'Milni & Tea' },
      { time: '11.00 am', description: 'Anand Karaj' },
      { time: '12.30 pm', description: 'Guru Ka Langar' },
    ],
    description: 'Together with their families, Riya and Guvraj invite you to join them for their marriage ceremony.',
  },
  {
    id: 'reception',
    eyebrow: 'Celebrate the newly-wedded couple',
    title: 'Wedding Reception',
    date: 'Saturday 23 October 2027',
    time: 'Drinks at 5pm · Reception at 6pm',
    venue: 'Easthampstead Park',
    address: ['Off Peacock Lane', 'Bracknell', 'Wokingham', 'RG40 3DF'],
    schedule: [
      { time: '5.00 pm', description: 'Drinks' },
      { time: '6.00 pm', description: 'Reception' },
    ],
    description: 'Together with our families, we would love you to celebrate the newly-wedded couple.',
    dressCode: 'Black Tie',
  },
];

export const weddingDetails = {
  bride: 'Riya',
  groom: 'Guvraj',
  dateRange: '16 — 23 October 2027',
  rsvpDeadline: '2027-09-01',
  rsvpDeadlineLabel: '1 September 2027 (provisional)',
};