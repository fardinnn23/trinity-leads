import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { normalizeMalaysianPhone } from '@/lib/phone';
import { computeLeadScore } from '@/lib/scoring';

export async function GET() {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  const { data, error } = await supabase.from('leads').select('*').order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ leads: data });
}

export async function POST(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  const body = await req.json();
  const normPhone = normalizeMalaysianPhone(body.phone || '');

  const { data: existing } = await supabase.from('leads').select('id, name, address, normalized_phone').limit(500);
  const dup = (existing || []).some((l) => {
    if (normPhone && l.normalized_phone === normPhone) return true;
    const keyA = `${(l.name || '').trim().toLowerCase()}|${(l.address || '').trim().toLowerCase()}`;
    const keyB = `${(body.name || '').trim().toLowerCase()}|${(body.address || '').trim().toLowerCase()}`;
    return keyB.length > 3 && keyA === keyB;
  });
  if (dup) return NextResponse.json({ error: 'Duplicate lead already exists in CRM.' }, { status: 409 });

  const { score, reasonLine } = computeLeadScore(body.signals || {});
  const { data, error } = await supabase
    .from('leads')
    .insert({
      place_id: body.place_id || null,
      name: body.name,
      segment: body.segment || 'Corporate Offices',
      state: body.state || 'Malaysia',
      address: body.address || '',
      phone: body.phone || '',
      normalized_phone: normPhone,
      whatsapp_url: body.whatsapp_url || null,
      website: body.website || null,
      email: body.email || null,
      facebook: body.facebook || null,
      instagram: body.instagram || null,
      rating: body.rating ?? null,
      reviews: body.reviews ?? 0,
      stage: body.stage || 'New',
      score,
      reason_line: reasonLine,
      uniform_guess: body.uniform_guess || '',
      signals: body.signals || {},
      order_value: Number(body.order_value) || 0,
      follow_up_date: body.follow_up_date || null,
      notes: body.notes || '',
      source: body.source || 'Manual Entry',
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ lead: data }, { status: 201 });
}

export async function PATCH(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  const { id, ...updates } = await req.json();
  if (!id) return NextResponse.json({ error: 'Missing lead id' }, { status: 400 });
  if (updates.signals) {
    const { score, reasonLine } = computeLeadScore(updates.signals);
    updates.score = score;
    updates.reason_line = reasonLine;
  }
  updates.updated_at = new Date().toISOString();
  const { data, error } = await supabase.from('leads').update(updates).eq('id', id).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ lead: data });
}

export async function DELETE(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  const { id } = await req.json();
  const { error } = await supabase.from('leads').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
