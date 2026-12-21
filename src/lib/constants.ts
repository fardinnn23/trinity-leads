export const SEGMENTS = [
  'Restaurants, Cafes & F&B Franchises',
  'Hotels & Resorts',
  'Car Dealerships & Workshops',
  'Construction, Engineering, O&G & Factories',
  'Logistics & Transport',
  'Retail, Supermarkets, Pharmacies, Clinics & Salons',
  'Security, Cleaning & Facility Management',
  'Event & Marathon Organisers',
  'Private Schools, Colleges & Tuition Centres',
  'Corporate Offices',
  'Startups & Local Brands (Merch)',
  'Gyms, Sports Clubs & Associations',
] as const;

export const MALAYSIA_STATES = [
  'Johor',
  'Kedah',
  'Kelantan',
  'Melaka',
  'Negeri Sembilan',
  'Pahang',
  'Penang',
  'Perak',
  'Perlis',
  'Sabah',
  'Sarawak',
  'Selangor',
  'Terengganu',
  'Kuala Lumpur',
  'Putrajaya',
  'Labuan',
] as const;

export const STAGES = [
  'New',
  'Contacted',
  'Replied',
  'Quote Sent',
  'Negotiating',
  'Won',
  'Lost',
] as const;

export const BM_KEYWORDS = [
  'pakaian seragam',
  'baju korporat',
  'baju uniform',
  'tempahan baju',
  'cap custom',
  'apron custom',
  'baju kor',
  'baju sukan',
  'baju kelas',
] as const;

export const SEGMENT_UNIFORM_MAP: Record<string, string> = {
  'Restaurants, Cafes & F&B Franchises': 'aprons, caps, polo shirts & crew tees',
  'Hotels & Resorts': 'front-desk shirts, kitchen jackets, aprons & staff uniforms',
  'Car Dealerships & Workshops': 'service advisor polos, mechanic coveralls & corporate caps',
  'Construction, Engineering, O&G & Factories': 'workwear shirts, safety vests, pants & factory uniforms',
  'Logistics & Transport': 'driver polo shirts, hi-vis vests, jackets & caps',
  'Retail, Supermarkets, Pharmacies, Clinics & Salons': 'retail polo tees, aprons, scrubs & corporate shirts',
  'Security, Cleaning & Facility Management': 'security uniforms, utility shirts, pants & caps',
  'Event & Marathon Organisers': 'event dry-fit t-shirts, crew vests & caps',
  'Private Schools, Colleges & Tuition Centres': 'baju sukan, baju kelas, corporate shirts & lanyards',
  'Corporate Offices': 'corporate F1 shirts, polo tees & event jackets',
  'Startups & Local Brands (Merch)': 'custom t-shirts, hoodies, caps & tote merch',
  'Gyms, Sports Clubs & Associations': 'sports jerseys, dry-fit tees & club polo shirts',
};

export interface BuyingSignals {
  manyOutlets?: boolean;
  newBranch?: boolean;
  hiring?: boolean;
  event?: boolean;
  largeHeadcount?: boolean;
  publicWa?: boolean;
  strongReviews?: boolean;
  existingUniform?: boolean;
}

export const SIGNAL_DEFS: { key: keyof BuyingSignals; label: string; short: string; weight: number }[] = [
  { key: 'manyOutlets', label: 'Many outlets / franchise', short: 'Multi-outlet / franchise', weight: 2 },
  { key: 'newBranch', label: 'New branch / opening / rebrand', short: 'New opening / rebrand', weight: 2 },
  { key: 'hiring', label: 'Hiring frontline staff', short: 'Hiring uniformed staff', weight: 1 },
  { key: 'event', label: 'Upcoming event / run / anniversary', short: 'Upcoming event', weight: 1.5 },
  { key: 'largeHeadcount', label: 'Large staff headcount (50+)', short: 'Large staff count', weight: 1.5 },
  { key: 'publicWa', label: 'Public WhatsApp listed', short: 'Public WA listed', weight: 1 },
  { key: 'strongReviews', label: 'Strong rating & many reviews', short: 'Active reviews', weight: 0.5 },
  { key: 'existingUniform', label: 'Already wears uniforms', short: 'Existing uniform look', weight: 1 },
];

export const DEFAULT_TEMPLATES = {
  en: {
    initial:
      "Hi {business_name} team! We're Trinity Returns, a Malaysian uniform & custom apparel factory (we supply brands like KFC & Honda). We make {uniform_guess} factory-direct for 50+ pcs. Would you like a free quote or design mockup? Reply NO anytime to opt out.",
    day3:
      'Hi {business_name}, checking in on custom {uniform_guess} from Trinity Returns Sdn Bhd. We can prepare a free digital mockup & factory-direct price for your team in {area}. Open to seeing a quote? Reply NO to opt out.',
    day7:
      "Hi {business_name}, last quick check-in from Trinity Returns! Whenever your team needs bulk {uniform_guess} (50+ pcs), we're ready with factory-direct pricing & free mockups. Shall I keep you on file? Reply NO to opt out.",
  },
  bm: {
    initial:
      'Salam pasukan {business_name}! Kami Trinity Returns, kilang pakaian seragam & tempahan baju di Malaysia (pelanggan termasuk KFC & Honda). Kami buat {uniform_guess} terus dari kilang (50+ helai). Boleh kami hantar sebut harga atau mockup percuma? Balas NO jika tidak berminat.',
    day3:
      'Salam {business_name}, susulan mesej tempahan {uniform_guess} dari Trinity Returns Sdn Bhd. Kami sedia buatkan mockup rekaan percuma & harga terus kilang untuk cawangan {area}. Boleh saya kongsikan sebut harga? Balas NO untuk berhenti.',
    day7:
      'Salam {business_name}, mesej susulan terakhir dari Trinity Returns. Jika ada keperluan baju seragam atau {uniform_guess} (50+ helai) nanti, kami sedia bantu. Perlu saya simpan maklumat untuk rujukan? Balas NO jika tidak perlu.',
  },
};

export const DAILY_WA_LIMIT = 40;
