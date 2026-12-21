import { computeLeadScore } from '@/lib/scoring';
import { SEGMENT_UNIFORM_MAP } from '@/lib/constants';
import { isMalaysianLandline, normalizeMalaysianPhone } from '@/lib/phone';

interface GooglePlace {
  business_status?: string;
  formatted_address?: string;
  formatted_phone_number?: string;
  geometry?: { location?: { lat(): number; lng(): number } };
  name?: string;
  place_id?: string;
  rating?: number;
  types?: string[];
  user_ratings_total?: number;
  website?: string;
}

interface PlacesService {
  textSearch(
    request: { query: string; region: string },
    callback: (results: GooglePlace[] | null, status: string) => void,
  ): void;
  getDetails(
    request: { placeId: string; fields: string[] },
    callback: (result: GooglePlace | null, status: string) => void,
  ): void;
}

interface GoogleMapsNamespace {
  maps: {
    places: {
      PlacesService: new (element: HTMLElement) => PlacesService;
      PlacesServiceStatus: { OK: string; ZERO_RESULTS: string };
    };
  };
}

declare global {
  interface Window {
    google?: GoogleMapsNamespace;
    __trinityGoogleMapsReady?: () => void;
  }
}

let mapsPromise: Promise<void> | null = null;

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (window.google?.maps.places) return Promise.resolve();
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const callbackName = '__trinityGoogleMapsReady';
    const timeout = window.setTimeout(() => {
      mapsPromise = null;
      reject(new Error('Google Maps did not load. Check the key and enabled APIs.'));
    }, 20000);

    window[callbackName] = () => {
      window.clearTimeout(timeout);
      delete window[callbackName];
      if (window.google?.maps.places) {
        resolve();
      } else {
        mapsPromise = null;
        reject(new Error('Google Maps loaded without the Places library.'));
      }
    };

    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeout);
      delete window[callbackName];
      mapsPromise = null;
      reject(new Error('Could not load Google Maps. Check the API key and referrer restrictions.'));
    };
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&callback=${callbackName}&loading=async&v=weekly`;
    document.head.appendChild(script);
  });

  return mapsPromise;
}

function serviceCall<T>(
  call: (callback: (result: T | null, status: string) => void) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    call((result, status) => {
      const places = window.google?.maps.places;
      if (status === places?.PlacesServiceStatus.OK && result) {
        resolve(result);
      } else if (status === places?.PlacesServiceStatus.ZERO_RESULTS) {
        reject(new Error('No matching businesses found.'));
      } else {
        reject(new Error(`Google Places request failed (${status}).`));
      }
    });
  });
}

export async function searchGooglePlaces(apiKey: string, query: string, segment: string, state: string) {
  await loadGoogleMaps(apiKey);

  const serviceElement = document.createElement('div');
  const service = new window.google!.maps.places.PlacesService(serviceElement);
  const places = await serviceCall<GooglePlace[]>((callback) => {
    service.textSearch({ query, region: 'MY' }, callback);
  });
  const candidates = places
    .filter((place) => place.place_id && place.business_status !== 'CLOSED_PERMANENTLY')
    .slice(0, 15);

  return Promise.all(candidates.map(async (place) => {
    const details = await serviceCall<GooglePlace>((callback) => {
      service.getDetails({
        placeId: place.place_id!,
        fields: [
          'business_status',
          'formatted_address',
          'formatted_phone_number',
          'geometry',
          'name',
          'place_id',
          'rating',
          'types',
          'user_ratings_total',
          'website',
        ],
      }, callback);
    });
    const phone = details.formatted_phone_number || '';
    const normalizedPhone = normalizeMalaysianPhone(phone);
    const isLandline = isMalaysianLandline(normalizedPhone);
    const resolvedSegment = segment === 'ALL' ? 'Corporate Offices' : segment;
    const signals = {
      publicWa: Boolean(normalizedPhone) && !isLandline,
      strongReviews: (details.rating || 0) >= 4.2 && (details.user_ratings_total || 0) >= 40,
      existingUniform: [
        'Restaurants, Cafes & F&B Franchises',
        'Hotels & Resorts',
        'Car Dealerships & Workshops',
        'Security, Cleaning & Facility Management',
      ].includes(resolvedSegment),
    };
    const { score, reasonLine } = computeLeadScore(signals);

    return {
      place_id: details.place_id || place.place_id,
      name: details.name || place.name || 'Unnamed Business',
      segment: resolvedSegment,
      state,
      address: details.formatted_address || place.formatted_address || '',
      phone,
      normalized_phone: normalizedPhone,
      whatsapp_url: null,
      website: details.website || null,
      rating: details.rating ?? null,
      reviews: details.user_ratings_total ?? 0,
      score,
      reason_line: reasonLine,
      uniform_guess: SEGMENT_UNIFORM_MAP[resolvedSegment] || 'uniforms & custom apparel',
      source: 'Google Places',
      location: details.geometry?.location
        ? { lat: details.geometry.location.lat(), lng: details.geometry.location.lng() }
        : null,
    };
  }));
}
