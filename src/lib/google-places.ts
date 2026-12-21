import { computeLeadScore } from '@/lib/scoring';
import { SEGMENT_UNIFORM_MAP } from '@/lib/constants';
import { isMalaysianLandline, normalizeMalaysianPhone } from '@/lib/phone';

interface GooglePlace {
  businessStatus?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  id?: string;
  location?: { lat(): number; lng(): number };
  nationalPhoneNumber?: string;
  rating?: number;
  userRatingCount?: number;
  websiteURI?: string;
}

interface PlaceSearchResult {
  places?: GooglePlace[];
}

interface PlacesLibrary {
  Place: {
    searchByText(request: {
      textQuery: string;
      fields: string[];
      region?: string;
      maxResultCount?: number;
    }): Promise<PlaceSearchResult>;
    prototype: {
      fetchFields(request: { fields: string[] }): Promise<void>;
    };
  };
}

interface GoogleMapsNamespace {
  maps: {
    importLibrary(name: 'places'): Promise<PlacesLibrary>;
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
  if (window.google?.maps.importLibrary) return Promise.resolve();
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
      if (!window.google?.maps.importLibrary) {
        mapsPromise = null;
        reject(new Error('Google Maps loaded without its JavaScript API.'));
        return;
      }
      resolve();
    };

    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeout);
      delete window[callbackName];
      mapsPromise = null;
      reject(new Error('Could not load Google Maps. Check that Maps JavaScript API is enabled and the key allows this website referrer.'));
    };
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&callback=${callbackName}&loading=async&v=weekly`;
    document.head.appendChild(script);
  });

  return mapsPromise;
}

export async function searchGooglePlaces(apiKey: string, query: string, segment: string, state: string) {
  await loadGoogleMaps(apiKey);
  const { Place } = await window.google!.maps.importLibrary('places');
  const { places = [] } = await Place.searchByText({
    textQuery: query,
    fields: [
      'businessStatus',
      'displayName',
      'formattedAddress',
      'id',
      'location',
      'nationalPhoneNumber',
      'rating',
      'userRatingCount',
      'websiteURI',
    ],
    region: 'MY',
    maxResultCount: 15,
  });
  const candidates = places
    .filter((place) => place.id && place.businessStatus !== 'CLOSED_PERMANENTLY');

  return candidates.map((place) => {
    const phone = place.nationalPhoneNumber || '';
    const normalizedPhone = normalizeMalaysianPhone(phone);
    const isLandline = isMalaysianLandline(normalizedPhone);
    const resolvedSegment = segment === 'ALL' ? 'Corporate Offices' : segment;
    const signals = {
      publicWa: Boolean(normalizedPhone) && !isLandline,
      strongReviews: (place.rating || 0) >= 4.2 && (place.userRatingCount || 0) >= 40,
      existingUniform: [
        'Restaurants, Cafes & F&B Franchises',
        'Hotels & Resorts',
        'Car Dealerships & Workshops',
        'Security, Cleaning & Facility Management',
      ].includes(resolvedSegment),
    };
    const { score, reasonLine } = computeLeadScore(signals);

    return {
      place_id: place.id,
      name: place.displayName?.text || 'Unnamed Business',
      segment: resolvedSegment,
      state,
      address: place.formattedAddress || '',
      phone,
      normalized_phone: normalizedPhone,
      whatsapp_url: null,
      website: place.websiteURI || null,
      rating: place.rating ?? null,
      reviews: place.userRatingCount ?? 0,
      score,
      reason_line: reasonLine,
      uniform_guess: SEGMENT_UNIFORM_MAP[resolvedSegment] || 'uniforms & custom apparel',
      source: 'Google Places',
      location: place.location
        ? { lat: place.location.lat(), lng: place.location.lng() }
        : null,
    };
  });
}
