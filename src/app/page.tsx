'use client';

import { useEffect, useState } from 'react';
import {
  Search, LayoutDashboard, Kanban, MessageSquareText, Users, Landmark, Settings,
  Globe, MapPin, MessageCircle, Star, Phone, Download, Ban, X, Plus, Loader2, LogOut,
} from 'lucide-react';
import {
  BM_KEYWORDS, DAILY_WA_LIMIT, DEFAULT_TEMPLATES, MALAYSIA_STATES, SEGMENTS, STAGES,
} from '@/lib/constants';
import { buildWhatsAppLink, isMalaysianLandline, normalizeMalaysianPhone } from '@/lib/phone';

type PageId = 'find' | 'dashboard' | 'pipeline' | 'templates' | 'lookalikes' | 'tenders' | 'settings';

const NAV: { id: PageId; label: string; icon: any }[] = [
  { id: 'find', label: 'Find Leads', icon: Search },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pipeline', label: 'My Leads', icon: Kanban },
  { id: 'templates', label: 'Templates', icon: MessageSquareText },
  { id: 'lookalikes', label: 'Lookalikes', icon: Users },
  { id: 'tenders', label: 'Tenders & Events', icon: Landmark },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PORTALS = [
  { title: 'ePerolehan (MOF Malaysia)', url: 'https://www.eperolehan.gov.my/en/home', desc: 'Official federal procurement portal for quotations and tenders.' },
  { title: 'MyProcurement (Treasury)', url: 'https://myprocurement.treasury.gov.my/', desc: 'Central Malaysian government procurement notices.' },
  { title: 'eGPA (Treasury Malaysia)', url: 'https://egpa.treasury.gov.my/', desc: 'Treasury procurement access system.' },
];

const EVENTS = [
  { title: 'Malaysia Marathon 2027 (KLCC)', url: 'https://malaysiamarathonofficial.com/', note: 'Official site lists 18–19 Sep 2027 (CheckPointSpot lists 15 Aug 2027).' },
  { title: 'Malaysia Runner Calendar', url: 'https://malaysiarunner.com/', note: 'Upcoming marathons and fun runs needing bulk dry-fit shirts.' },
];

export default function TrinityLeadsApp() {
  const [authed, setAuthed] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [page, setPage] = useState<PageId>('find');
  const [toast, setToast] = useState('');

  // Search state
  const [scope, setScope] = useState<'ALL' | 'STATE'>('ALL');
  const [selectedState, setSelectedState] = useState('Selangor');
  const [segment, setSegment] = useState<string>(SEGMENTS[0]);
  const [keyword, setKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchMeta, setSearchMeta] = useState<{ query?: string; cached?: boolean; error?: string }>({});

  // CRM state
  const [leads, setLeads] = useState<any[]>([]);
  const [dncList, setDncList] = useState<any[]>([]);
  const [waStats, setWaStats] = useState({ today: 0, week: 0 });
  const [templates, setTemplates] = useState<any>(DEFAULT_TEMPLATES);

  // WhatsApp modal
  const [waLead, setWaLead] = useState<any | null>(null);
  const [waLang, setWaLang] = useState<'en' | 'bm'>('en');
  const [waStep, setWaStep] = useState<'initial' | 'day3' | 'day7'>('initial');
  const [waMsg, setWaMsg] = useState('');

  // Lookalike
  const [lookalikeInput, setLookalikeInput] = useState('KFC');

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }

  async function loadAllData() {
    const [lRes, oRes, dRes, tRes] = await Promise.all([
      fetch('/api/leads'), fetch('/api/outreach'), fetch('/api/dnc'), fetch('/api/templates'),
    ]);
    if (lRes.status === 401) { setAuthed(false); return; }
    setAuthed(true);
    const lJson = await lRes.json().catch(() => ({ leads: [] }));
    const oJson = await oRes.json().catch(() => ({ today: 0, week: 0 }));
    const dJson = await dRes.json().catch(() => ({ list: [] }));
    const tJson = await tRes.json().catch(() => ({ templates: DEFAULT_TEMPLATES }));
    setLeads(lJson.leads || []);
    setWaStats({ today: oJson.today || 0, week: oJson.week || 0 });
    setDncList(dJson.list || []);
    setTemplates(tJson.templates || DEFAULT_TEMPLATES);
  }

  useEffect(() => { loadAllData(); }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    if (!res.ok) { setAuthError('Incorrect passcode'); return; }
    await loadAllData();
  }

  async function handleLogout() {
    await fetch('/api/auth', { method: 'DELETE' });
    setAuthed(false);
    setPasscode('');
  }

  async function runLiveSearch() {
    setSearching(true);
    setSearchMeta({});
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, state: selectedState, segment, keyword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSearchMeta({ error: json.error || 'Search failed' });
        setSearchResults([]);
      } else {
        setSearchResults(json.results || []);
        setSearchMeta({ query: json.query, cached: json.cached });
        notify(json.cached ? 'Loaded from Supabase cache (0 API cost)' : `Found ${json.results?.length || 0} live businesses`);
      }
    } catch {
      setSearchMeta({ error: 'Network error calling search API.' });
    } finally {
      setSearching(false);
    }
  }

  async function saveLead(lead: any) {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead),
    });
    const json = await res.json();
    if (!res.ok) { notify(json.error || 'Could not save lead'); return; }
    setLeads((prev) => [json.lead, ...prev]);
    notify('Saved to My Leads!');
  }

  async function updateStage(id: string, stage: string) {
    const res = await fetch('/api/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, stage }),
    });
    if (res.ok) {
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage } : l)));
      notify(`Moved to ${stage}`);
    }
  }

  async function addToDnc(lead: any) {
    await fetch('/api/dnc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: lead.name, phone: lead.phone, reason: 'Opted out' }),
    });
    if (lead.id) await fetch('/api/leads', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: lead.id }) });
    await loadAllData();
    notify('Added to Do Not Contact list');
  }

  function openWa(lead: any) {
    setWaLead(lead);
    const body = templates[waLang]?.[waStep] || DEFAULT_TEMPLATES.en.initial;
    setWaMsg(
      body
        .replace(/\{business_name\}/g, lead.name || 'team')
        .replace(/\{area\}/g, lead.state || 'Malaysia')
        .replace(/\{uniform_guess\}/g, lead.uniform_guess || 'uniforms & custom apparel')
    );
  }

  function refreshWaTemplate(lang: 'en' | 'bm', step: 'initial' | 'day3' | 'day7') {
    setWaLang(lang);
    setWaStep(step);
    if (!waLead) return;
    const body = templates[lang]?.[step] || DEFAULT_TEMPLATES.en.initial;
    setWaMsg(
      body
        .replace(/\{business_name\}/g, waLead.name || 'team')
        .replace(/\{area\}/g, waLead.state || 'Malaysia')
        .replace(/\{uniform_guess\}/g, waLead.uniform_guess || 'uniforms & custom apparel')
    );
  }

  function exportCsv() {
    const headers = ['Name', 'Segment', 'State', 'Address', 'Phone', 'WhatsApp', 'Stage', 'Score', 'OrderValue_RM', 'Source', 'Website'];
    const rows = leads.map((l) =>
      [l.name, l.segment, l.state, l.address, l.phone, l.normalized_phone, l.stage, l.score, l.order_value, l.source, l.website]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trinity_leads_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!authed) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white rounded-2xl p-7 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-navy-900 text-gold-400 font-extrabold text-lg flex items-center justify-center">T</div>
            <div>
              <h1 className="font-extrabold text-lg text-navy-900">Trinity Leads</h1>
              <p className="text-xs text-slate-500">Live B2B Uniform CRM</p>
            </div>
          </div>
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter passcode"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm"
          />
          {authError && <p className="text-xs text-red-600 font-semibold">{authError}</p>}
          <button type="submit" className="w-full py-3 rounded-xl bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-sm">
            Sign In
          </button>
        </form>
      </div>
    );
  }

  const dncPhones = new Set(dncList.map((d) => d.normalized_phone).filter(Boolean));
  const visibleResults = searchResults.filter((r) => !dncPhones.has(r.normalized_phone));
  const wonValue = leads.filter((l) => l.stage === 'Won').reduce((s, l) => s + (Number(l.order_value) || 0), 0);
  const waPhone = waLead ? normalizeMalaysianPhone(waLead.whatsapp_url || waLead.phone) : '';
  const waLandline = isMalaysianLandline(waPhone);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-navy-900 text-white p-4">
        <div className="flex items-center gap-2.5 pb-5 border-b border-navy-800">
          <div className="w-9 h-9 rounded-xl bg-navy-800 border border-gold-500/60 text-gold-400 font-extrabold flex items-center justify-center">T</div>
          <div>
            <div className="font-extrabold text-sm">Trinity Leads</div>
            <div className="text-[10px] text-gold-400">Live Mode</div>
          </div>
        </div>
        <nav className="flex-1 py-4 space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                  page === item.id ? 'bg-gold-500 text-navy-950' : 'text-slate-300 hover:bg-navy-800'
                }`}
              >
                <Icon className="w-4 h-4" /> {item.label}
              </button>
            );
          })}
        </nav>
        <div className="pt-3 border-t border-navy-800 space-y-2">
          <div className="text-xs flex justify-between"><span className="text-slate-400">WA Today</span><span className="font-bold text-gold-400">{waStats.today}/{DAILY_WA_LIMIT}</span></div>
          <button onClick={handleLogout} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-navy-800 text-xs text-slate-300 hover:text-white"><LogOut className="w-3.5 h-3.5" /> Lock</button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 lg:pl-60 pb-20 lg:pb-8">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
          <h2 className="font-bold text-navy-900">{NAV.find((n) => n.id === page)?.label}</h2>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${waStats.today >= DAILY_WA_LIMIT ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
            {waStats.today}/{DAILY_WA_LIMIT} WA Today
          </span>
        </header>

        <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
          {page === 'find' && (
            <>
              <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-sm">
                <div className="flex gap-2">
                  <button onClick={() => setScope('ALL')} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${scope === 'ALL' ? 'bg-navy-900 text-gold-400 border-navy-900' : 'bg-slate-50 text-slate-600 border-slate-200'}`}><Globe className="w-3.5 h-3.5" /> Entire Malaysia</button>
                  <button onClick={() => setScope('STATE')} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${scope === 'STATE' ? 'bg-navy-900 text-gold-400 border-navy-900' : 'bg-slate-50 text-slate-600 border-slate-200'}`}><MapPin className="w-3.5 h-3.5" /> State by State</button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <select value={segment} onChange={(e) => setSegment(e.target.value)} className="md:col-span-5 rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white">
                    <option value="ALL">All 12 Segments</option>
                    {SEGMENTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {scope === 'STATE' ? (
                    <select value={selectedState} onChange={(e) => setSelectedState(e.target.value)} className="md:col-span-4 rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white">
                      {MALAYSIA_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                  ) : (
                    <div className="md:col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-navy-800">All 13 States + 3 WP</div>
                  )}
                  <button onClick={runLiveSearch} disabled={searching} className="md:col-span-3 rounded-xl bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-sm py-2.5 flex items-center justify-center gap-2 disabled:opacity-60">
                    {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Find Live Leads
                  </button>
                </div>
                <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Optional keyword (EN or BM): franchise, pakaian seragam, baju korporat..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                <div className="flex flex-wrap gap-1.5">
                  {BM_KEYWORDS.map((kw) => (
                    <button key={kw} onClick={() => setKeyword(keyword === kw ? '' : kw)} className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${keyword === kw ? 'bg-gold-500 text-navy-950 border-gold-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>{kw}</button>
                  ))}
                </div>
                {searchMeta.error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">{searchMeta.error}</div>}
                {searchMeta.query && <div className="text-[11px] text-slate-500">Query: <code className="font-mono bg-slate-100 px-1 rounded">{searchMeta.query}</code> {searchMeta.cached && <span className="text-emerald-700 font-bold ml-2">• Cached</span>}</div>}
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleResults.map((lead, idx) => {
                  const landline = isMalaysianLandline(lead.normalized_phone || '');
                  return (
                    <div key={lead.place_id || idx} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col gap-2.5">
                      <div className="flex justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold text-slate-500">{lead.source}</div>
                          <h3 className="font-bold text-navy-900">{lead.name}</h3>
                          <p className="text-xs text-slate-500">{lead.address}</p>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-navy-900 text-gold-400 font-extrabold text-sm flex items-center justify-center shrink-0">{lead.score}/10</div>
                      </div>
                      <div className="text-xs bg-slate-50 rounded-lg px-2.5 py-1.5 text-navy-800"><strong>Why:</strong> {lead.reason_line}</div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{lead.phone || 'No phone'}</span>
                        {lead.phone && (landline ? <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">Landline</span> : <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">WA Ready</span>)}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Star className="w-3.5 h-3.5 text-gold-500 fill-gold-500" /> {lead.rating ?? '—'} ({lead.reviews})
                        {lead.website && <a href={lead.website} target="_blank" rel="noreferrer" className="underline text-navy-700 ml-auto">Website</a>}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button onClick={() => openWa(lead)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${landline ? 'bg-slate-200 text-slate-700' : 'wa-btn'}`}><MessageCircle className="w-4 h-4" /> WhatsApp</button>
                        <button onClick={() => saveLead(lead)} className="px-3.5 py-2.5 rounded-xl border border-navy-900 text-navy-900 text-xs font-bold flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Save</button>
                        <button onClick={() => addToDnc(lead)} className="px-2.5 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:text-red-700"><Ban className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {page === 'dashboard' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl border p-4"><div className="text-xs text-slate-500">Saved Leads</div><div className="text-2xl font-extrabold text-navy-900">{leads.length}</div></div>
                <div className="bg-white rounded-2xl border p-4"><div className="text-xs text-slate-500">WA This Week</div><div className="text-2xl font-extrabold text-emerald-700">{waStats.week}</div></div>
                <div className="bg-white rounded-2xl border p-4"><div className="text-xs text-slate-500">Deals Won</div><div className="text-2xl font-extrabold text-navy-900">{leads.filter((l) => l.stage === 'Won').length}</div></div>
                <div className="bg-white rounded-2xl border p-4"><div className="text-xs text-slate-500">Total Won (RM)</div><div className="text-2xl font-extrabold text-gold-600">{wonValue.toLocaleString()}</div></div>
              </div>
              <div className="bg-white rounded-2xl border p-5 space-y-2.5">
                <h3 className="font-bold text-sm text-navy-900">Leads by Stage</h3>
                {STAGES.map((st) => {
                  const count = leads.filter((l) => l.stage === st).length;
                  const pct = leads.length ? Math.round((count / leads.length) * 100) : 0;
                  return (
                    <div key={st} className="space-y-1">
                      <div className="flex justify-between text-xs"><span>{st}</span><span className="font-bold">{count}</span></div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-navy-900 rounded-full" style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {page === 'pipeline' && (
            <div className="space-y-4">
              <div className="flex justify-end"><button onClick={exportCsv} className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Export CSV</button></div>
              <div className="flex gap-3 overflow-x-auto pb-4">
                {STAGES.map((st) => {
                  const col = leads.filter((l) => l.stage === st);
                  return (
                    <div key={st} className="shrink-0 w-72 bg-slate-100 rounded-2xl p-3 space-y-2">
                      <div className="font-bold text-xs text-navy-900 flex justify-between"><span>{st}</span><span>{col.length}</span></div>
                      {col.map((l) => (
                        <div key={l.id} className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
                          <div className="font-bold text-xs text-navy-900">{l.name}</div>
                          <div className="text-[11px] text-slate-500">{l.state} • {l.phone}</div>
                          <select value={l.stage} onChange={(e) => updateStage(l.id, e.target.value)} className="w-full rounded-lg border px-2 py-1 text-[11px]">
                            {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                          <button onClick={() => openWa(l)} className="w-full py-1.5 rounded-lg wa-btn text-[11px] font-bold">WhatsApp</button>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {page === 'templates' && (
            <div className="space-y-4">
              {(['en', 'bm'] as const).map((lang) => (
                <div key={lang} className="bg-white rounded-2xl border p-5 space-y-3">
                  <h3 className="font-bold text-sm text-navy-900">{lang === 'en' ? 'English Templates' : 'Bahasa Malaysia Templates'}</h3>
                  {(['initial', 'day3', 'day7'] as const).map((step) => (
                    <div key={step}>
                      <label className="text-xs font-semibold text-slate-600">{step.toUpperCase()}</label>
                      <textarea rows={3} value={templates[lang]?.[step] || ''} onChange={(e) => setTemplates({ ...templates, [lang]: { ...templates[lang], [step]: e.target.value } })} className="w-full rounded-xl border p-2.5 text-xs mt-1" />
                    </div>
                  ))}
                </div>
              ))}
              <button onClick={async () => { await fetch('/api/templates', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ templates }) }); notify('Templates saved to Supabase'); }} className="px-5 py-2.5 rounded-xl bg-navy-900 text-gold-400 text-xs font-bold">Save Templates</button>
            </div>
          )}

          {page === 'lookalikes' && (
            <div className="bg-white rounded-2xl border p-5 space-y-3">
              <h3 className="font-bold text-sm text-navy-900">Lookalike Lead Finder</h3>
              <input value={lookalikeInput} onChange={(e) => setLookalikeInput(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Enter existing client (e.g. KFC, Honda)" />
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { t: `${lookalikeInput} Franchisees & Dealers`, q: `${lookalikeInput} dealer OR franchise` },
                  { t: `${lookalikeInput} Competitors in Malaysia`, q: lookalikeInput.toLowerCase().includes('honda') ? 'car dealership 3S centre' : 'fast food restaurant chain' },
                ].map((c) => (
                  <button key={c.t} onClick={() => { setKeyword(c.q); setPage('find'); }} className="p-4 rounded-xl border border-slate-200 hover:border-gold-500 text-left">
                    <div className="font-bold text-xs text-navy-900">{c.t}</div>
                    <div className="text-[11px] text-slate-500 mt-1">Search: {c.q}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {page === 'tenders' && (
            <div className="space-y-4">
              <div className="grid md:grid-cols-3 gap-3">
                {PORTALS.map((p) => (
                  <a key={p.title} href={p.url} target="_blank" rel="noreferrer" className="bg-white rounded-2xl border p-4 hover:border-gold-500">
                    <div className="font-bold text-sm text-navy-900">{p.title}</div>
                    <p className="text-xs text-slate-500 mt-1">{p.desc}</p>
                  </a>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                {EVENTS.map((ev) => (
                  <a key={ev.title} href={ev.url} target="_blank" rel="noreferrer" className="bg-white rounded-2xl border p-4 hover:border-gold-500">
                    <div className="font-bold text-sm text-navy-900">{ev.title}</div>
                    <p className="text-xs text-slate-500 mt-1">{ev.note}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {page === 'settings' && (
            <div className="bg-white rounded-2xl border p-5 space-y-3">
              <h3 className="font-bold text-sm text-navy-900">Do Not Contact List ({dncList.length})</h3>
              <p className="text-xs text-slate-500">API keys live safely inside Vercel Environment Variables (never exposed in the browser).</p>
              {dncList.map((d) => (
                <div key={d.id} className="flex justify-between text-xs border-b py-2">
                  <span>{d.name} ({d.phone})</span>
                  <button onClick={async () => { await fetch('/api/dnc', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: d.id }) }); loadAllData(); }} className="underline text-navy-800">Restore</button>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-navy-900 text-slate-300 flex justify-around py-2 z-30">
        {NAV.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return <button key={item.id} onClick={() => setPage(item.id)} className={`flex flex-col items-center text-[10px] ${page === item.id ? 'text-gold-400' : ''}`}><Icon className="w-5 h-5" />{item.label.split(' ')[0]}</button>;
        })}
      </nav>

      {/* WhatsApp Modal */}
      {waLead && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl p-5 space-y-3">
            <div className="flex justify-between items-center"><h3 className="font-bold text-navy-900">{waLead.name}</h3><button onClick={() => setWaLead(null)}><X className="w-5 h-5" /></button></div>
            {waLandline && <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">Landline detected — call directly or use a mobile number from their website.</div>}
            <div className="flex gap-2">
              <button onClick={() => refreshWaTemplate('en', waStep)} className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${waLang === 'en' ? 'bg-navy-900 text-gold-400' : ''}`}>EN</button>
              <button onClick={() => refreshWaTemplate('bm', waStep)} className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${waLang === 'bm' ? 'bg-navy-900 text-gold-400' : ''}`}>BM</button>
              <select value={waStep} onChange={(e) => refreshWaTemplate(waLang, e.target.value as any)} className="rounded-lg border px-2 text-xs">
                <option value="initial">Day 0</option><option value="day3">Day 3</option><option value="day7">Day 7</option>
              </select>
            </div>
            <textarea rows={4} value={waMsg} onChange={(e) => setWaMsg(e.target.value)} className="w-full rounded-xl border p-2.5 text-sm" />
            <a
              href={buildWhatsAppLink(waPhone, waMsg)}
              target="_blank"
              rel="noreferrer"
              onClick={async () => {
                await fetch('/api/outreach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lead_id: waLead.id, lead_name: waLead.name }) });
                if (waLead.id && waLead.stage === 'New') await updateStage(waLead.id, 'Contacted');
                setWaStats((s) => ({ today: s.today + 1, week: s.week + 1 }));
                setWaLead(null);
              }}
              className="w-full py-3 rounded-xl wa-btn font-bold text-sm flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Open WhatsApp &amp; Log Send
            </a>
          </div>
        </div>
      )}

      {toast && <div className="fixed bottom-20 right-4 z-50 bg-navy-900 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-lg">{toast}</div>}
    </div>
  );
}
