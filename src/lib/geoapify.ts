import { computeLeadScore } from '@/lib/scoring';
import { SEGMENT_UNIFORM_MAP } from '@/lib/constants';
import { isMalaysianLandline, normalizeMalaysianPhone } from '@/lib/phone';

interface GeoapifyResult {
  categories?: unknown;
  city?: unknown;
  country_code?: unknown;
  datasource?: {
    raw?: Record<string, unknown>;
  };
  formatted?: unknown;
  lat?: unknown;
  lon?: unknown;
  name?: unknown;
  phone?: unknown;
  place_id?: unknown;
  rating?: unknown;
  state?: unknown;
  website?: unknown;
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
  'Restaurants, Cafes & F&B Franchises': ['catering'],
  'Hotels & Resorts': ['accommodation.hotel'],
  'Car Dealerships & Workshops': ['commercial'],
  'Construction, Engineering, O&G & Factories': ['commercial'],
  'Logistics & Transport': ['commercial'],
  'Retail, Supermarkets, Pharmacies, Clinics & Salons': ['commercial'],
  'Security, Cleaning & Facility Management': ['commercial'],
  'Event & Marathon Organisers': ['entertainment', 'leisure'],
  'Private Schools, Colleges & Tuition Centres': ['commercial'],
  'Corporate Offices': ['commercial'],
  'Startups & Local Brands (Merch)': ['commercial'],
  'Gyms, Sports Clubs & Associations': ['leisure'],
};

const SEARCH_CENTERS: Record<string, [number, number]> = {
  Malaysia: [102.0, 4.2],
  Johor: [103.5, 1.9],
  Kedah: [100.5, 6.1],
  Kelantan: [102.2, 5.7],
  Melaka: [102.25, 2.2],
  'Negeri Sembilan': [102.1, 2.7],
  Pahang: [102.4, 3.8],
  Penang: [100.3, 5.4],
  Perak: [101.0, 4.8],
  Perlis: [100.25, 6.5],
  Sabah: [116.1, 5.9],
  Sarawak: [110.4, 1.6],
  Selangor: [101.5, 3.2],
  Terengganu: [103.1, 5.3],
  'Kuala Lumpur': [101.7, 3.14],
  Putrajaya: [101.7, 2.93],
  Labuan: [115.24, 5.28],
};

function firstValue(...values: unknown[]): string {
  return values.find((value): value is string => typeof value === 'string' && value.trim().length > 0)?.trim() || '';
}

function scopeBias(state: string): string {
  const [longitude, latitude] = SEARCH_CENTERS[state] || SEARCH_CENTERS.Malaysia;
  return `proximity:${longitude},${latitude}`;
}

function matchedSegment(categories: unknown): string {
  if (!Array.isArray(categories)) return 'Corporate Offices';
  const values = categories.filter((category): category is string => typeof category === 'string');
  if (values.some((category) => category === 'catering' || category.startsWith('catering.'))) {
    return 'Restaurants, Cafes & F&B Franchises';
  }
  if (values.some((category) => category === 'accommodation.hotel' || category.startsWith('accommodation.hotel.'))) {
    return 'Hotels & Resorts';
  }
  if (values.some((category) => category === 'entertainment' || category.startsWith('entertainment.') ||
    category === 'leisure' || category.startsWith('leisure.'))) {
    return 'Event & Marathon Organisers';
  }
  return 'Corporate Offices';
}

export async function searchGeoapifyPlaces(apiKey: string, segment: string, state: string) {
  const categories = segment === 'ALL'
    ? [...new Set(Object.values(SEGMENT_CATEGORIES).flat())]
    : SEGMENT_CATEGORIES[segment] || SEGMENT_CATEGORIES['Corporate Offices'];
  const params = new URLSearchParams({
    categories: categories.join(','),
    bias: scopeBias(state),
    limit: '20',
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
    const key = firstValue(result.place_id) || `${name.toLowerCase()}-${result.lat}-${result.lon}`;
    if (!uniqueResults.has(key)) uniqueResults.set(key, result);
  }
  if (uniqueResults.size === 0) {
    throw new Error('Geoapify returned places without business names. Try a broader business segment.');
  }

  return [...uniqueResults.entries()].map(([placeId, result]) => {
    const raw = result.datasource?.raw || {};
    const resolvedSegment = segment === 'ALL' ? matchedSegment(result.categories) : segment;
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
      state: firstValue(result.state, result.city, state),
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
