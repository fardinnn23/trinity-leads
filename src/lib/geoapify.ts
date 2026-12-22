import { computeLeadScore } from '@/lib/scoring';
import { SEGMENT_UNIFORM_MAP } from '@/lib/constants';
import { isMalaysianLandline, normalizeMalaysianPhone } from '@/lib/phone';

interface GeoapifyResult {
  categories?: string[];
  city?: string;
  country_code?: string;
  datasource?: {
    raw?: Record<string, string | undefined>;
  };
  formatted?: string;
  lat?: number;
  lon?: number;
  name?: string;
  phone?: string;
  place_id?: string;
  rating?: number;
  state?: string;
  website?: string;
}

interface GeoapifyResponse {
  message?: string;
  results?: GeoapifyResult[];
  features?: Array<{
    geometry?: { coordinates?: [number, number] };
    properties?: GeoapifyResult;
  }>;
}

const SEGMENT_CATEGORIES: Record<string, string[]> = {
  'Restaurants, Cafes & F&B Franchises': ['catering.restaurant', 'catering.cafe', 'catering.fast_food'],
  'Hotels & Resorts': ['accommodation.hotel', 'accommodation.motel', 'accommodation.guest_house'],
  'Car Dealerships & Workshops': ['commercial.car', 'commercial.vehicle', 'service.vehicle', 'service.car_repair'],
  'Construction, Engineering, O&G & Factories': ['building.construction', 'production.factory', 'office.company'],
  'Logistics & Transport': ['commercial', 'office.company'],
  'Retail, Supermarkets, Pharmacies, Clinics & Salons': [
    'commercial.supermarket', 'commercial.shopping_mall', 'commercial.clothing',
    'healthcare.pharmacy', 'healthcare.clinic', 'service.beauty',
  ],
  'Security, Cleaning & Facility Management': ['service', 'office.company'],
  'Event & Marathon Organisers': ['leisure.sports_centre', 'sport', 'tourism.attraction'],
  'Private Schools, Colleges & Tuition Centres': ['education.school', 'education.college', 'education.university'],
  'Corporate Offices': ['office.company', 'office', 'building.commercial'],
  'Startups & Local Brands (Merch)': ['office.company', 'commercial.clothing', 'craft'],
  'Gyms, Sports Clubs & Associations': ['leisure.fitness_centre', 'leisure.sports_centre', 'sport'],
};

function firstValue(...values: Array<string | undefined>): string {
  return values.find((value) => value?.trim())?.trim() || '';
}

export async function searchGeoapifyPlaces(apiKey: string, segment: string, state: string) {
  const categories = segment === 'ALL'
    ? [...new Set(Object.values(SEGMENT_CATEGORIES).flat())]
    : SEGMENT_CATEGORIES[segment] || SEGMENT_CATEGORIES['Corporate Offices'];
  const params = new URLSearchParams({
    categories: categories.join(','),
    filter: scopeFilter(state),
    limit: '50',
    lang: 'en',
    apiKey,
  });
  const response = await fetch(`https://api.geoapify.com/v2/places?${params}`);
  const payload = await response.json() as GeoapifyResponse;

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Geoapify rejected the key. Check that the key is active and its allowed referrers include this GitHub Pages site.');
    }
    throw new Error(payload.message || `Geoapify search failed (${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(payload.message || `Geoapify search failed (${response.status}).`);
  }

  const results: GeoapifyResult[] = payload.features
    ? payload.features.map((feature) => ({
        ...feature.properties,
        lon: feature.geometry?.coordinates?.[0] ?? feature.properties?.lon,
        lat: feature.geometry?.coordinates?.[1] ?? feature.properties?.lat,
      }))
    : payload.results || [];
  if (results.length === 0) {
    throw new Error(`Geoapify found no places tagged in the "${segment === 'ALL' ? 'selected segments' : segment}" category for ${state}. Try another segment or select Entire Malaysia.`);
  }

  const uniqueResults = new Map<string, GeoapifyResult>();
  for (const result of results) {
    const name = firstValue(result.name, result.datasource?.raw?.name);
    if (!name) continue;
    const key = result.place_id || `${name.toLowerCase()}-${result.lat}-${result.lon}`;
    if (!uniqueResults.has(key)) uniqueResults.set(key, result);
  }
  if (uniqueResults.size === 0) {
    throw new Error('Geoapify returned places without business names. Try a broader business segment.');
  }

  return [...uniqueResults.entries()].map(([placeId, result]) => {
    const raw = result.datasource?.raw || {};
    const resolvedSegment = segment === 'ALL'
      ? Object.entries(SEGMENT_CATEGORIES).find(([, categories]) =>
          categories.some((category) => result.categories?.includes(category))
        )?.[0] || 'Corporate Offices'
      : segment;
    const phone = firstValue(result.phone, raw.phone, raw['contact:phone'], raw['contact:mobile']);
    const websiteValue = firstValue(result.website, raw.website, raw['contact:website']);
    const website = websiteValue && /^https?:\/\//i.test(websiteValue)
      ? websiteValue
      : websiteValue ? `https://${websiteValue}` : null;
    const normalizedPhone = normalizeMalaysianPhone(phone);
    const isLandline = isMalaysianLandline(normalizedPhone);
    const signals = {
      publicWa: Boolean(normalizedPhone) && !isLandline,
      existingUniform: [
        'Restaurants, Cafes & F&B Franchises',
        'Hotels & Resorts',
        'Car Dealerships & Workshops',
        'Security, Cleaning & Facility Management',
      ].includes(resolvedSegment),
    };
    const { score, reasonLine } = computeLeadScore(signals);

    return {
      place_id: placeId,
      name: firstValue(result.name, raw.name) || 'Unnamed Business',
      segment: resolvedSegment,
      state: result.state || result.city || state,
      address: firstValue(result.formatted, raw.formatted),
      phone,
      normalized_phone: normalizedPhone,
      whatsapp_url: null,
      website,
      rating: null,
      reviews: null,
      score,
      reason_line: reasonLine,
      uniform_guess: SEGMENT_UNIFORM_MAP[resolvedSegment] || 'uniforms & custom apparel',
      source: 'Geoapify / OpenStreetMap',
      location: typeof result.lat === 'number' && typeof result.lon === 'number'
        ? { lat: result.lat, lng: result.lon }
        : null,
    };
  });
}

function scopeFilter(state: string): string {
  return state === 'Malaysia' ? 'countrycode:my' : `place:${state}`;
}
