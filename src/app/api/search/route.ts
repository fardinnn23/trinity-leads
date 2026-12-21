import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { normalizeMalaysianPhone, isMalaysianLandline } from '@/lib/phone';
import { computeLeadScore } from '@/lib/scoring';
import { SEGMENT_UNIFORM_MAP } from '@/lib/constants';

async function enrichWebsite(websiteUrl?: string) {
  if (!websiteUrl || !websiteUrl.startsWith('http')) return {};
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(websiteUrl, { signal: controller.signal, headers: { 'User-Agent': 'TrinityLeadsBot/1.0' } });
    clearTimeout(timer);
    if (!res.ok) return {};
    const html = (await res.text()).slice(0, 150000);
    const waMatch = html.match(/https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\?phone=)\/?[0-9+]+/i);
    const emailMatch = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const fbMatch = html.match(/https?:\/\/(?:www\.)?facebook\.com\/[a-zA-Z0-9._-]+/i);
    const igMatch = html.match(/https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9._-]+/i);
    return {
      whatsapp_url: waMatch ? waMatch[0] : undefined,
      email: emailMatch ? emailMatch[0] : undefined,
      facebook: fbMatch ? fbMatch[0] : undefined,
      instagram: igMatch ? igMatch[0] : undefined,
    };
  } catch {
    return {};
  }
}

export async function POST(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'Missing GOOGLE_PLACES_API_KEY in server environment variables.' }, { status: 500 });
  }

  const { scope, state, segment, keyword } = await req.json();
  const locationText = scope === 'ALL' ? 'Malaysia' : `${state}, Malaysia`;
  const term = [keyword, segment === 'ALL' ? 'uniform company OR corporate office' : segment].filter(Boolean).join(' ');
  const textQuery = `${term} in ${locationText}`;
  const cacheKey = textQuery.toLowerCase().trim();

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: cached } = await supabase.from('search_cache').select('results').eq('cache_key', cacheKey).maybeSingle();
    if (cached) return NextResponse.json({ results: cached.results, query: textQuery, cached: true });
  }

  const placesRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.formattedAddress,places.internationalPhoneNumber,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.businessStatus',
    },
    body: JSON.stringify({ textQuery, regionCode: 'MY', pageSize: 15 }),
  });

  if (!placesRes.ok) {
    const errText = await placesRes.text();
    return NextResponse.json({ error: `Google Places API error (${placesRes.status}): ${errText.slice(0, 200)}` }, { status: 502 });
  }

  const json = await placesRes.json();
  const openPlaces = (Array.isArray(json.places) ? json.places : []).filter((p: any) => p.businessStatus !== 'CLOSED_PERMANENTLY');

  const results = await Promise.all(
    openPlaces.map(async (p: any) => {
      const phoneRaw = p.nationalPhoneNumber || p.internationalPhoneNumber || '';
      const normPhone = normalizeMalaysianPhone(phoneRaw);
      const isLandline = isMalaysianLandline(normPhone);
      const enriched = await enrichWebsite(p.websiteUri);
      const signals = {
        publicWa: Boolean(enriched.whatsapp_url) || (Boolean(normPhone) && !isLandline),
        strongReviews: (p.rating || 0) >= 4.2 && (p.userRatingCount || 0) >= 40,
        existingUniform: ['Restaurants, Cafes & F&B Franchises', 'Hotels & Resorts', 'Car Dealerships & Workshops', 'Security, Cleaning & Facility Management'].includes(segment),
      };
      const { score, reasonLine } = computeLeadScore(signals);
      const resolvedSeg = segment === 'ALL' ? 'Corporate Offices' : segment;

      return {
        place_id: p.id,
        name: p.displayName?.text || 'Unnamed Business',
        segment: resolvedSeg,
        state: scope === 'ALL' ? 'Malaysia' : state,
        address: p.formattedAddress || '',
        phone: phoneRaw,
        normalized_phone: normPhone,
        whatsapp_url: enriched.whatsapp_url || null,
        website: p.websiteUri || null,
        email: enriched.email || null,
        facebook: enriched.facebook || null,
        instagram: enriched.instagram || null,
        rating: p.rating ?? null,
        reviews: p.userRatingCount ?? 0,
        score,
        reason_line: reasonLine,
        uniform_guess: SEGMENT_UNIFORM_MAP[resolvedSeg] || 'uniforms & custom apparel',
        signals,
        source: enriched.whatsapp_url ? 'Google Places + Website' : 'Google Places API',
      };
    })
  );

  if (supabase && results.length > 0) {
    await supabase.from('search_cache').upsert({ cache_key: cacheKey, query_text: textQuery, results });
  }
  return NextResponse.json({ results, query: textQuery, cached: false });
}
