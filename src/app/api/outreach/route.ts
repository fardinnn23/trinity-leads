import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET() {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ today: 0, week: 0 });
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const { data } = await supabase.from('outreach_log').select('sent_date').gte('sent_date', weekAgo);
  const rows = data || [];
  return NextResponse.json({ today: rows.filter((r) => r.sent_date === today).length, week: rows.length });
}

export async function POST(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ ok: true });
  const { lead_id, lead_name } = await req.json();
  await supabase.from('outreach_log').insert({
    lead_id: lead_id || null,
    lead_name: lead_name || '',
    sent_date: new Date().toISOString().slice(0, 10),
  });
  return NextResponse.json({ ok: true });
}
