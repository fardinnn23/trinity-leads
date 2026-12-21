import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { normalizeMalaysianPhone } from '@/lib/phone';

export async function GET() {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ list: [] });
  const { data } = await supabase.from('dnc_list').select('*').order('created_at', { ascending: false });
  return NextResponse.json({ list: data || [] });
}

export async function POST(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  const { name, phone, reason } = await req.json();
  const { data, error } = await supabase
    .from('dnc_list')
    .insert({ name, phone: phone || '', normalized_phone: normalizeMalaysianPhone(phone || ''), reason: reason || 'Opted out' })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: data });
}

export async function DELETE(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  const { id } = await req.json();
  await supabase.from('dnc_list').delete().eq('id', id);
  return NextResponse.json({ ok: true });
}
