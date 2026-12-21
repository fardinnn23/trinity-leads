import { computeLeadScore } from '@/lib/scoring';
import { SEGMENT_UNIFORM_MAP } from '@/lib/constants';
import { isMalaysianLandline, normalizeMalaysianPhone } from '@/lib/phone';

interface GeoapifyResult {
  address_line1?: string;
  address_line2?: string;
  category?: string;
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
  result_type?: string;
  state?: string;
  website?: string;
}

interface GeoapifyResponse {
  message?: string;
  results?: GeoapifyResult[];
}

function firstValue(...values: Array<string | undefined>): string {
  return values.find((value) => value?.trim())?.trim() || '';
}

export async function searchGeoapifyPlaces(apiKey: string, query: string, segment: string, state: string) {
  const params = new URLSearchParams({
    text: query,
    filter: 'countrycode:my',
    format: 'json',
    limit: '20',
    lang: 'en',
    apiKey,
  });
  const response = await fetch(`https://api.geoapify.com/v1/geocode/search?${params}`);
  const payload = await response.json() as GeoapifyResponse;

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Geoapify rejected the key. Check that the key is active and its allowed referrers include this GitHub Pages site.');
    }
    throw new Error(payload.message || `Geoapify search failed (${response.status}).`);
  }

  const results = payload.results || [];
  if (results.length === 0) throw new Error('No matching businesses found.');

  const resolvedSegment = segment === 'ALL' ? 'Corporate Offices' : segment;
  const uniqueResults = new Map<string, GeoapifyResult>();
  for (const result of results) {
    const name = firstValue(result.name, result.address_line1);
    if (!name || result.country_code?.toLowerCase() !== 'my') continue;
    const key = result.place_id || `${name.toLowerCase()}-${result.lat}-${result.lon}`;
    if (!uniqueResults.has(key)) uniqueResults.set(key, result);
  }

  return [...uniqueResults.entries()].map(([placeId, result]) => {
    const raw = result.datasource?.raw || {};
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
      name: firstValue(result.name, result.address_line1) || 'Unnamed Business',
      segment: resolvedSegment,
      state: result.state || result.city || state,
      address: firstValue(result.formatted, result.address_line2),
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
