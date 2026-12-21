import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { DEFAULT_TEMPLATES } from '@/lib/constants';

export async function GET() {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ templates: DEFAULT_TEMPLATES });
  const { data } = await supabase.from('message_templates').select('*');
  const merged = JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
  (data || []).forEach((row: any) => {
    if (merged[row.lang] && row.step in merged[row.lang]) merged[row.lang][row.step] = row.body;
  });
  return NextResponse.json({ templates: merged });
}

export async function PUT(req: Request) {
  if (!isAuthenticated()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  const { templates } = await req.json();
  const rows: any[] = [];
  for (const lang of ['en', 'bm']) {
    for (const step of ['initial', 'day3', 'day7']) {
      rows.push({ id: `${lang}_${step}`, lang, step, body: templates?.[lang]?.[step] || '' });
    }
  }
  await supabase.from('message_templates').upsert(rows);
  return NextResponse.json({ ok: true });
}
