'use client';

import React, { useEffect, useMemo, useState } from 'react';
import DataTable from '@/components/admin/DataTable';
import { getBrowserClient } from '@/lib/supabase';
import { useAuth } from '@/lib/context/AuthContext';
import { useCatalog } from '@/lib/context/CatalogContext';
import { hasPermission, isOwner } from '@/lib/roles';
import { campaignEmail } from '@/lib/email/templates';
import { EMPTY_FILTERS } from '@/lib/email/audience';
import { RWANDA_PROVINCES } from '@/lib/utils/rwanda';
import { toKigaliInput, fromKigaliInput } from '@/lib/promotions';
import { formatDate } from '@/lib/utils/formatDate';
import { Download, Trash2, Send, Users, Settings, Mail, Plus, X, CheckCircle2, AlertTriangle, RefreshCw, Copy } from 'lucide-react';

const inputClass = 'w-full p-2.5 text-xs bg-charcoal-dark border border-gold/30 text-ivory focus:outline-none focus:border-gold';
const labelClass = 'text-[10px] uppercase tracking-widest text-gold font-semibold';
const DISTRICTS = RWANDA_PROVINCES.flatMap((p) => p.districts);

async function marketing(action, extra = {}) {
  const res = await fetch('/api/marketing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...extra }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function Notice({ message }) {
  if (!message.text) return null;
  return (
    <div
      className={`p-3 text-xs rounded-sm border ${
        message.type === 'error' ? 'bg-red-900/20 border-red-500/30 text-red-300' : 'bg-olive/30 border-gold/30 text-gold'
      }`}
    >
      {message.text}
    </div>
  );
}

export default function EmailMarketingPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState('campaigns');
  const [message, setMessage] = useState({ type: '', text: '' });
  const canSend = hasPermission(profile, 'campaigns.send');

  return (
    <div className="space-y-6">
      <div className="border-b border-gold/20 pb-4">
        <h2 className="font-serif-luxury text-2xl font-bold text-ivory">Email Marketing</h2>
        <p className="text-xs text-ivory/60 font-light">
          Campaigns go only to people who agreed to receive marketing emails, through Brevo. Order emails are separate and
          always sent.
        </p>
      </div>

      <div className="flex gap-6 border-b border-gold/20 text-xs uppercase tracking-widest font-semibold overflow-x-auto">
        {[
          ['campaigns', 'Campaigns', Send],
          ['subscribers', 'Subscribers', Users],
          ['setup', 'Brevo Setup', Settings],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => {
              setTab(key);
              setMessage({ type: '', text: '' });
            }}
            className={`pb-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              tab === key ? 'border-gold text-gold' : 'border-transparent text-ivory/50 hover:text-ivory'
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      <Notice message={message} />

      {tab === 'campaigns' && <CampaignsTab canSend={canSend} profile={profile} setMessage={setMessage} />}
      {tab === 'subscribers' && <SubscribersTab setMessage={setMessage} />}
      {tab === 'setup' && <SetupTab canSend={canSend} owner={isOwner(profile)} setMessage={setMessage} />}
    </div>
  );
}

// ---------------------------------------------------------------- Campaigns

const emptyCampaign = () => ({
  name: '',
  subject: '',
  previewText: '',
  heading: '',
  body: '',
  imageUrl: '',
  buttonText: '',
  buttonUrl: '',
});

const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');

function CampaignsTab({ canSend, profile, setMessage }) {
  const [campaigns, setCampaigns] = useState(null);
  const [composing, setComposing] = useState(false);

  const load = () =>
    marketing('campaigns')
      .then((d) => setCampaigns(d.campaigns))
      .catch((err) => {
        setCampaigns([]);
        setMessage({ type: 'error', text: 'Could not load campaigns: ' + err.message });
      });
  useEffect(() => {
    load();
  }, []);

  const columns = [
    {
      header: 'Campaign',
      cell: (row) => (
        <div>
          <p className="font-semibold text-ivory">{row.name}</p>
          <p className="text-[10px] text-ivory/60">{row.subject}</p>
          <p className="text-[10px] text-ivory/40">
            {row.status === 'scheduled' ? `Scheduled for ${formatDate(row.scheduled_at, 'short')}` : formatDate(row.created_at, 'short')}
            {row.sent_by && ` · by ${row.sent_by.full_name || row.sent_by.email}`}
          </p>
        </div>
      ),
    },
    { header: 'Recipients', cell: (row) => <span className="text-ivory">{row.recipients}</span> },
    {
      header: 'Delivered · Opened · Clicked',
      cell: (row) => {
        const s = row.stats;
        if (!s) return <span className="text-[10px] text-ivory/40">{row.status === 'scheduled' ? 'Not sent yet' : 'No statistics yet'}</span>;
        return (
          <div className="text-[11px] text-ivory/80 whitespace-nowrap">
            {s.delivered ?? 0} · <span className="text-gold">{pct(s.uniqueViews ?? 0, s.delivered)}</span> ·{' '}
            <span className="text-gold">{pct(s.uniqueClicks ?? 0, s.delivered)}</span>
            {s.unsubscriptions ? <span className="block text-[10px] text-ivory/40">{s.unsubscriptions} unsubscribed</span> : null}
          </div>
        );
      },
    },
  ];

  if (composing) {
    return (
      <Composer
        profile={profile}
        onClose={() => setComposing(false)}
        onSent={(text) => {
          setComposing(false);
          setMessage({ type: 'success', text });
          load();
        }}
        setMessage={setMessage}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <p className="text-xs text-ivory/60">Opens and clicks come from Brevo and can take a few hours to fill in.</p>
        {canSend && (
          <button
            onClick={() => setComposing(true)}
            className="px-5 py-2.5 bg-gold text-charcoal text-xs uppercase tracking-widest font-bold flex items-center gap-1.5 w-fit shrink-0"
          >
            <Plus size={16} /> New Campaign
          </button>
        )}
      </div>
      {campaigns === null ? (
        <p className="text-xs text-ivory/50">Loading…</p>
      ) : campaigns.length === 0 ? (
        <p className="text-xs text-ivory/50 border border-dashed border-gold/20 p-8 text-center">No campaigns sent yet.</p>
      ) : (
        <DataTable columns={columns} data={campaigns} searchPlaceholder="Search campaigns..." />
      )}
    </div>
  );
}

function AudiencePicker({ filters, setFilters }) {
  const { allProducts, collections, categories } = useCatalog();
  const set = (key, value) => setFilters({ ...filters, [key]: value });
  const toggleDistrict = (d) =>
    set('districts', filters.districts.includes(d) ? filters.districts.filter((x) => x !== d) : [...filters.districts, d]);

  return (
    <div className="space-y-3">
      <label className={`${labelClass} block`}>
        Send to
        <select value={filters.who} onChange={(e) => set('who', e.target.value)} className={`${inputClass} mt-1`}>
          <option value="all">All subscribers</option>
          <option value="customers">Subscribers who have bought from the website</option>
          <option value="non_customers">Subscribers who haven't bought yet</option>
        </select>
      </label>
      <details className="border border-gold/15 rounded-sm p-3" open={filters.districts.length > 0}>
        <summary className="text-[10px] uppercase tracking-widest text-gold font-semibold cursor-pointer">
          District of their last delivery {filters.districts.length > 0 && `(${filters.districts.length})`}
        </summary>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-3">
          {DISTRICTS.map((d) => (
            <label key={d} className="flex items-center gap-1.5 text-[11px] text-ivory/80 cursor-pointer">
              <input type="checkbox" checked={filters.districts.includes(d)} onChange={() => toggleDistrict(d)} className="accent-[#BFA355]" />
              {d}
            </label>
          ))}
        </div>
      </details>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className={labelClass}>
          Bought from collection
          <select value={filters.collectionId} onChange={(e) => set('collectionId', e.target.value)} className={`${inputClass} mt-1`}>
            <option value="">Any</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Bought from category
          <select value={filters.categoryId} onChange={(e) => set('categoryId', e.target.value)} className={`${inputClass} mt-1`}>
            <option value="">Any</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Bought product
          <select value={filters.productId} onChange={(e) => set('productId', e.target.value)} className={`${inputClass} mt-1`}>
            <option value="">Any</option>
            {allProducts.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Spent at least (RWF)
          <input type="number" min="0" value={filters.minSpent} onChange={(e) => set('minSpent', e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          Ordered in the last … days
          <input type="number" min="1" value={filters.orderedWithinDays} onChange={(e) => set('orderedWithinDays', e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className={labelClass}>
          No order for … days
          <input type="number" min="1" value={filters.notOrderedForDays} onChange={(e) => set('notOrderedForDays', e.target.value)} className={`${inputClass} mt-1`} />
        </label>
      </div>
      <p className="text-[10px] text-ivory/40">
        Purchase filters use paid website orders by the same email address. In-store sales aren't linked to emails.
      </p>
    </div>
  );
}

function Composer({ profile, onClose, onSent, setMessage }) {
  const [campaign, setCampaign] = useState(emptyCampaign());
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });
  const [audience, setAudience] = useState(null); // { count, sample }
  const [testEmail, setTestEmail] = useState(profile?.email || '');
  const [schedule, setSchedule] = useState('');
  const [busy, setBusy] = useState('');
  const set = (key, value) => setCampaign({ ...campaign, [key]: value });

  // Recount the audience shortly after the filters change
  useEffect(() => {
    setAudience(null);
    const t = setTimeout(() => {
      marketing('audience', { filters })
        .then(setAudience)
        .catch((err) => setMessage({ type: 'error', text: 'Could not count the audience: ' + err.message }));
    }, 400);
    return () => clearTimeout(t);
  }, [filters]);

  const preview = useMemo(() => campaignEmail(campaign, { test: true }), [campaign]);

  const run = async (kind, fn) => {
    setBusy(kind);
    setMessage({ type: '', text: '' });
    try {
      await fn();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy('');
    }
  };

  const sendTest = () =>
    run('test', async () => {
      const { sentTo } = await marketing('test', { campaign, testEmail });
      setMessage({ type: 'success', text: `Test sent to ${sentTo}. Check the inbox (and spam folder).` });
    });

  const send = () => {
    if (!audience?.count) return;
    const when = schedule ? ` on ${new Date(fromKigaliInput(schedule)).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })}` : ' now';
    if (!confirm(`Send "${campaign.subject}" to ${audience.count} subscriber${audience.count === 1 ? '' : 's'}${when}? This can't be undone.`)) return;
    run('send', async () => {
      const result = await marketing('send', { campaign, filters, scheduledAt: schedule ? fromKigaliInput(schedule) : null });
      onSent(
        result.scheduledAt
          ? `Campaign scheduled for ${new Date(result.scheduledAt).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })} (Kigali time) to ${result.recipients} subscribers.`
          : `Campaign sent to ${result.recipients} subscribers.`
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="font-serif-luxury text-xl font-bold text-ivory">New Campaign</h3>
        <button onClick={onClose} className="text-ivory/60 hover:text-gold flex items-center gap-1 text-xs uppercase tracking-widest">
          <X size={16} /> Close
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="space-y-6">
          <section className="bg-charcoal border border-gold/20 p-5 rounded-sm space-y-3">
            <h4 className="text-xs uppercase tracking-widest text-gold font-semibold">1. Message</h4>
            <label className={`${labelClass} block`}>
              Subject line
              <input value={campaign.subject} onChange={(e) => set('subject', e.target.value)} maxLength={150} placeholder="e.g. The Christmas Collection is here" className={`${inputClass} mt-1`} />
            </label>
            <label className={`${labelClass} block`}>
              Preview text (shown after the subject in the inbox)
              <input value={campaign.previewText} onChange={(e) => set('previewText', e.target.value)} maxLength={150} className={`${inputClass} mt-1`} />
            </label>
            <label className={`${labelClass} block`}>
              Image link (optional, https)
              <input value={campaign.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} placeholder="https://…" className={`${inputClass} mt-1`} />
            </label>
            <label className={`${labelClass} block`}>
              Heading
              <input value={campaign.heading} onChange={(e) => set('heading', e.target.value)} maxLength={150} className={`${inputClass} mt-1`} />
            </label>
            <label className={`${labelClass} block`}>
              Message (leave an empty line between paragraphs)
              <textarea value={campaign.body} onChange={(e) => set('body', e.target.value)} rows={8} className={`${inputClass} mt-1`} />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className={labelClass}>
                Button text (optional)
                <input value={campaign.buttonText} onChange={(e) => set('buttonText', e.target.value)} maxLength={40} placeholder="Shop the collection" className={`${inputClass} mt-1`} />
              </label>
              <label className={labelClass}>
                Button link
                <input value={campaign.buttonUrl} onChange={(e) => set('buttonUrl', e.target.value)} placeholder="https://…" className={`${inputClass} mt-1`} />
              </label>
            </div>
            <label className={`${labelClass} block`}>
              Internal name (only you see it)
              <input value={campaign.name} onChange={(e) => set('name', e.target.value)} maxLength={100} placeholder="Defaults to the subject" className={`${inputClass} mt-1`} />
            </label>
          </section>

          <section className="bg-charcoal border border-gold/20 p-5 rounded-sm space-y-3">
            <h4 className="text-xs uppercase tracking-widest text-gold font-semibold">2. Audience</h4>
            <AudiencePicker filters={filters} setFilters={setFilters} />
            <p className="text-sm text-ivory">
              {audience === null ? 'Counting…' : <><strong className="text-gold">{audience.count}</strong> subscriber{audience.count === 1 ? '' : 's'} match</>}
            </p>
            {audience?.allowance != null && (
              <p className={`text-[11px] ${audience.count > audience.allowance ? 'text-red-300' : 'text-ivory/50'}`}>
                Brevo can send {audience.allowance} more campaign emails today ({audience.reserved} kept for order emails).
                {audience.count > audience.allowance && ' Narrow the audience or schedule it for tomorrow.'}
              </p>
            )}
          </section>

          <section className="bg-charcoal border border-gold/20 p-5 rounded-sm space-y-4">
            <h4 className="text-xs uppercase tracking-widest text-gold font-semibold">3. Test and send</h4>
            <div className="flex flex-col sm:flex-row gap-2">
              <input type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="Send a test to…" className={inputClass} />
              <button
                onClick={sendTest}
                disabled={busy !== '' || !campaign.subject || !campaign.body}
                className="px-4 py-2.5 border border-gold text-gold text-[10px] uppercase tracking-widest font-bold whitespace-nowrap disabled:opacity-40"
              >
                {busy === 'test' ? 'Sending…' : 'Send test'}
              </button>
            </div>
            <label className={`${labelClass} block`}>
              Schedule (Kigali time, optional; leave empty to send now)
              <input
                type="datetime-local"
                value={schedule}
                min={toKigaliInput(new Date(Date.now() + 10 * 60 * 1000).toISOString())}
                onChange={(e) => setSchedule(e.target.value)}
                className={`${inputClass} [color-scheme:dark] mt-1`}
              />
            </label>
            <button
              onClick={send}
              disabled={busy !== '' || !campaign.subject || !campaign.body || !audience?.count}
              className="w-full py-3 bg-gold text-charcoal text-xs uppercase tracking-widest font-bold flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Send size={14} />
              {busy === 'send'
                ? 'Sending…'
                : `${schedule ? 'Schedule' : 'Send now'}${audience?.count ? ` to ${audience.count}` : ''}`}
            </button>
          </section>
        </div>

        <div className="xl:sticky xl:top-24 self-start">
          <p className={`${labelClass} mb-2`}>Preview</p>
          <div className="border border-gold/20 rounded-sm overflow-hidden bg-white">
            <div className="px-4 py-2 border-b text-[11px] text-charcoal/70 bg-ivory">
              <strong>{campaign.subject || 'Subject line'}</strong>
              {campaign.previewText && <span className="text-charcoal/50"> — {campaign.previewText}</span>}
            </div>
            <iframe title="Email preview" sandbox="" srcDoc={preview} className="w-full h-[640px] bg-white" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Subscribers

const SOURCE_LABELS = { footer: 'Website form', signup: 'Registration', checkout: 'Checkout', account: 'Account page' };

function SubscribersTab({ setMessage }) {
  const [subscribers, setSubscribers] = useState(null);
  const [showUnsubscribed, setShowUnsubscribed] = useState(false);

  useEffect(() => {
    getBrowserClient()
      .from('newsletter_subscribers')
      .select('id, email, full_name, source, created_at, unsubscribed_at, brevo_synced_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setMessage({ type: 'error', text: 'Could not load subscribers: ' + error.message });
        setSubscribers(data || []);
      });
  }, []);

  const list = (subscribers || []).filter((s) => showUnsubscribed || !s.unsubscribed_at);
  const active = (subscribers || []).filter((s) => !s.unsubscribed_at).length;

  const handleRemove = async (subscriber) => {
    if (!confirm(`Delete ${subscriber.email} and their consent record? To stop emails but keep the record, they can unsubscribe instead.`)) return;
    const { error } = await getBrowserClient().from('newsletter_subscribers').delete().eq('id', subscriber.id);
    if (error) {
      setMessage({ type: 'error', text: 'Could not remove subscriber: ' + error.message });
      return;
    }
    setSubscribers((current) => current.filter((s) => s.id !== subscriber.id));
  };

  const handleExportCSV = () => {
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Email', 'Name', 'Source', 'Subscribed', 'Unsubscribed'].map(cell).join(','),
      ...list.map((s) =>
        [s.email, s.full_name, SOURCE_LABELS[s.source] || s.source, s.created_at?.slice(0, 10), s.unsubscribed_at?.slice(0, 10)].map(cell).join(',')
      ),
    ];
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'abba_newsletter_subscribers.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns = [
    {
      header: 'Subscriber',
      cell: (row) => (
        <div>
          <p className="font-semibold text-ivory flex items-center gap-2">
            <Mail size={13} className="text-gold" /> {row.email}
          </p>
          {row.full_name && <p className="text-[10px] text-ivory/60">{row.full_name}</p>}
        </div>
      ),
    },
    {
      header: 'Consent',
      cell: (row) => (
        <div className="text-[11px] text-ivory/70">
          <p>{SOURCE_LABELS[row.source] || row.source}</p>
          <p className="text-[10px] text-ivory/40">{formatDate(row.created_at, 'short')}</p>
        </div>
      ),
    },
    {
      header: 'Status',
      cell: (row) =>
        row.unsubscribed_at ? (
          <span className="text-[10px] uppercase tracking-widest text-ivory/40">Unsubscribed {formatDate(row.unsubscribed_at, 'short')}</span>
        ) : (
          <span className="text-[10px] uppercase tracking-widest text-green-300">
            Active{!row.brevo_synced_at && <span className="block normal-case tracking-normal text-yellow-300/80">not in Brevo yet</span>}
          </span>
        ),
    },
    {
      header: 'Actions',
      cell: (row) => (
        <button onClick={() => handleRemove(row)} className="text-[10px] uppercase tracking-widest font-semibold text-red-300 hover:text-red-200 flex items-center gap-1 whitespace-nowrap">
          <Trash2 size={12} /> Delete
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <p className="text-xs text-ivory/70">
          <strong className="text-gold text-sm">{active}</strong> active subscribers
          <label className="ml-4 inline-flex items-center gap-1.5 text-[11px] text-ivory/60 cursor-pointer">
            <input type="checkbox" checked={showUnsubscribed} onChange={(e) => setShowUnsubscribed(e.target.checked)} className="accent-[#BFA355]" />
            Show unsubscribed
          </label>
        </p>
        <button
          onClick={handleExportCSV}
          disabled={!list.length}
          className="px-5 py-2.5 border border-gold text-gold text-xs uppercase tracking-widest font-bold flex items-center gap-1.5 w-fit disabled:opacity-40"
        >
          <Download size={14} /> Export CSV
        </button>
      </div>
      {subscribers === null ? <p className="text-xs text-ivory/50">Loading…</p> : <DataTable columns={columns} data={list} searchPlaceholder="Search subscribers..." />}
    </div>
  );
}

// ---------------------------------------------------------------- Brevo setup

function Step({ done, title, children }) {
  return (
    <div className="flex gap-3">
      {done ? <CheckCircle2 size={18} className="text-green-300 shrink-0 mt-0.5" /> : <AlertTriangle size={18} className="text-yellow-300 shrink-0 mt-0.5" />}
      <div className="space-y-2 min-w-0 flex-1">
        <p className="text-sm text-ivory font-semibold">{title}</p>
        <div className="text-xs text-ivory/70 space-y-2">{children}</div>
      </div>
    </div>
  );
}

function SetupTab({ canSend, owner, setMessage }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState('');

  const load = () => marketing('status').then(setStatus).catch((err) => setMessage({ type: 'error', text: err.message }));
  useEffect(() => {
    load();
  }, []);

  const run = (kind, fn) => async () => {
    setBusy(kind);
    setMessage({ type: '', text: '' });
    try {
      setMessage({ type: 'success', text: await fn() });
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy('');
    }
  };

  if (!status) return <p className="text-xs text-ivory/50">Checking Brevo…</p>;
  const connected = status.configured && status.account;

  return (
    <div className="bg-charcoal border border-gold/20 p-6 rounded-sm space-y-6 max-w-3xl">
      <Step done={status.configured} title="1. Add your Brevo details to the website">
        <p>
          In Brevo, create an API key (SMTP &amp; API → API keys) and verify a sender address (Senders, Domains &amp; Dedicated IPs). Then add
          these to Vercel (Settings → Environment Variables) and to <code className="text-gold">.env.local</code>, and redeploy:
        </p>
        <ul className="font-mono text-[11px] space-y-0.5">
          {['BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'BREVO_SENDER_NAME (optional, default ABBA)', 'BREVO_WEBHOOK_SECRET (any long random text)'].map((k) => (
            <li key={k} className={status.missing.includes(k.split(' ')[0]) ? 'text-yellow-300' : 'text-green-300'}>
              {status.missing.includes(k.split(' ')[0]) ? '✗' : '✓'} {k}
            </li>
          ))}
        </ul>
        <p className="text-ivory/50">The API key is secret: add it as a Secret on Vercel and never share it.</p>
      </Step>

      <Step done={connected} title="2. Connection">
        {connected ? (
          <p>
            Connected to <strong className="text-ivory">{status.account.company || status.account.email}</strong>
            {status.account.plan && ` (${status.account.plan} plan)`}. Emails are sent as{' '}
            <strong className="text-ivory">{status.sender?.name} &lt;{status.sender?.email}&gt;</strong>.
          </p>
        ) : (
          <p className={status.accountError ? 'text-red-300' : ''}>{status.accountError || 'Not connected yet.'}</p>
        )}
      </Step>

      <Step done={Boolean(status.listId)} title="3. Newsletter list and contact fields in Brevo">
        <p>Creates the “ABBA Newsletter” list and the fields used for targeting (district, orders, total spent, last order).</p>
        {canSend && connected && (
          <button
            onClick={run('setup', async () => `Brevo is set up (list #${(await marketing('setup')).listId}).`)}
            disabled={busy !== ''}
            className="px-4 py-2 bg-gold text-charcoal text-[10px] uppercase tracking-widest font-bold disabled:opacity-40"
          >
            {busy === 'setup' ? 'Setting up…' : status.listId ? 'Run setup again' : 'Set up Brevo'}
          </button>
        )}
      </Step>

      <Step done={status.listId && status.counts.notSynced === 0} title="4. Subscribers in Brevo">
        <p>
          {status.counts.active} active subscribers · {status.counts.unsubscribed} unsubscribed ·{' '}
          <span className={status.counts.notSynced ? 'text-yellow-300' : ''}>{status.counts.notSynced} not in Brevo yet</span>. New sign-ups
          are added automatically; this copies everyone (with their latest order details) in one go.
        </p>
        {connected && status.listId && (
          <button
            onClick={run('sync', async () => {
              const r = await marketing('sync');
              return `${r.synced} subscribers sent to Brevo${r.finished ? '.' : '; Brevo is still importing them, check again in a few minutes.'}`;
            })}
            disabled={busy !== ''}
            className="px-4 py-2 border border-gold text-gold text-[10px] uppercase tracking-widest font-bold flex items-center gap-1.5 disabled:opacity-40"
          >
            <RefreshCw size={12} /> {busy === 'sync' ? 'Syncing…' : 'Sync all subscribers'}
          </button>
        )}
      </Step>

      <Step done={!status.missing.includes('BREVO_WEBHOOK_SECRET')} title="5. Unsubscribes back to ABBA (webhook)">
        <p>
          In Brevo → Settings → Webhooks, add a <strong>marketing</strong> webhook for the events “Unsubscribed”, “Marked as spam” and
          “Hard bounce”, with this URL:
        </p>
        {owner && status.webhookUrl ? (
          <div className="flex gap-2">
            <input readOnly value={status.webhookUrl} onFocus={(e) => e.target.select()} className={`${inputClass} font-mono text-[10px]`} />
            <button onClick={() => navigator.clipboard?.writeText(status.webhookUrl)} className="px-3 border border-gold/40 text-gold" title="Copy">
              <Copy size={13} />
            </button>
          </div>
        ) : (
          <p className="text-ivory/50">{owner ? 'Add BREVO_WEBHOOK_SECRET first.' : 'Only the owner can see this link (it contains a secret).'}</p>
        )}
        <p className="text-ivory/50">The site must be publicly reachable for Brevo to call it (Vercel Deployment Protection off).</p>
      </Step>
    </div>
  );
}
