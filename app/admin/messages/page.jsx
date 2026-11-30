'use client';

import React, { useEffect, useState } from 'react';
import { getBrowserClient } from '@/lib/supabase';
import { useAuth } from '@/lib/context/AuthContext';
import { formatDate } from '@/lib/utils/formatDate';
import { Mail, MessageCircle, Phone, Trash2, Inbox, Award } from 'lucide-react';

const STATUS_STYLES = {
  new: 'text-yellow-300 border-yellow-400/40',
  replied: 'text-green-300 border-green-400/40',
  closed: 'text-ivory/40 border-ivory/20',
};

const whatsappHref = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  const international = digits.startsWith('250') ? digits : digits.startsWith('0') ? `250${digits.slice(1)}` : digits;
  return international ? `https://wa.me/${international}` : null;
};

export default function AdminMessagesPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState(null);
  const [filter, setFilter] = useState('open'); // open | all | contact | ambassador
  const [errorMsg, setErrorMsg] = useState('');

  const load = () =>
    getBrowserClient()
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)
      .then(({ data, error }) => {
        if (error) setErrorMsg('Could not load messages: ' + error.message);
        setMessages(data || []);
      });

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (message, status) => {
    const { error } = await getBrowserClient()
      .from('contact_messages')
      .update({ status, handled_by: user?.id, handled_at: new Date().toISOString() })
      .eq('id', message.id);
    if (error) setErrorMsg('Could not update the message: ' + error.message);
    else setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, status } : m)));
  };

  const remove = async (message) => {
    if (!confirm(`Delete the message from ${message.name}?`)) return;
    const { error } = await getBrowserClient().from('contact_messages').delete().eq('id', message.id);
    if (error) setErrorMsg('Could not delete the message: ' + error.message);
    else setMessages((list) => list.filter((m) => m.id !== message.id));
  };

  const shown = (messages || []).filter((m) =>
    filter === 'open' ? m.status === 'new' : filter === 'all' ? true : m.kind === filter
  );
  const newCount = (messages || []).filter((m) => m.status === 'new').length;

  return (
    <div className="space-y-6">
      <div className="border-b border-gold/20 pb-4">
        <h2 className="font-serif-luxury text-2xl font-bold text-ivory">Messages</h2>
        <p className="text-xs text-ivory/60 font-light">
          Contact form messages and ambassador applications. Each one is also emailed to the owners; replying to that email
          answers the sender.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-widest font-semibold">
        {[
          ['open', `New (${newCount})`],
          ['contact', 'Contact form'],
          ['ambassador', 'Ambassador applications'],
          ['all', 'All'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-3 py-2 border rounded-sm ${filter === key ? 'border-gold text-gold bg-gold/10' : 'border-gold/20 text-ivory/60 hover:text-ivory'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {errorMsg && <div className="p-3 bg-red-900/20 border border-red-500/30 text-red-300 text-xs rounded-sm">{errorMsg}</div>}

      {messages === null ? (
        <p className="text-xs text-ivory/50">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="text-xs text-ivory/50 border border-dashed border-gold/20 p-8 text-center flex flex-col items-center gap-2">
          <Inbox size={22} className="text-gold/50" /> {filter === 'open' ? 'No new messages.' : 'No messages here.'}
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((m) => {
            const wa = whatsappHref(m.phone);
            const subject = encodeURIComponent(`Re: ${m.subject || (m.kind === 'ambassador' ? 'Your ABBA ambassador application' : 'Your message to ABBA')}`);
            return (
              <article key={m.id} className="bg-charcoal border border-gold/20 p-5 rounded-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-ivory flex flex-wrap items-center gap-2">
                      {m.kind === 'ambassador' && <Award size={14} className="text-gold" />}
                      {m.name}
                      <span className={`text-[9px] uppercase tracking-widest font-semibold border px-1.5 py-0.5 rounded-sm ${STATUS_STYLES[m.status]}`}>
                        {m.status}
                      </span>
                    </p>
                    <p className="text-[11px] text-ivory/60 break-all">
                      {m.email}
                      {m.phone && ` · ${m.phone}`}
                      {m.social_handle && ` · ${m.social_handle}`}
                    </p>
                  </div>
                  <span className="text-[10px] text-ivory/40 shrink-0">{formatDate(m.created_at, 'short')}</span>
                </div>
                {m.subject && <p className="text-xs font-semibold text-gold">{m.subject}</p>}
                {m.message && <p className="text-xs text-ivory/80 whitespace-pre-line leading-relaxed">{m.message}</p>}
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gold/10 text-[10px] uppercase tracking-widest font-semibold">
                  <a href={`mailto:${m.email}?subject=${subject}`} className="text-gold hover:text-ivory flex items-center gap-1">
                    <Mail size={12} /> Reply by email
                  </a>
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="text-gold hover:text-ivory flex items-center gap-1">
                      <MessageCircle size={12} /> WhatsApp
                    </a>
                  )}
                  {m.phone && (
                    <a href={`tel:${m.phone}`} className="text-gold hover:text-ivory flex items-center gap-1">
                      <Phone size={12} /> Call
                    </a>
                  )}
                  <span className="flex-1" />
                  {m.status !== 'replied' && (
                    <button onClick={() => setStatus(m, 'replied')} className="text-green-300 hover:text-ivory">Mark replied</button>
                  )}
                  {m.status !== 'closed' && (
                    <button onClick={() => setStatus(m, 'closed')} className="text-ivory/60 hover:text-ivory">Close</button>
                  )}
                  {m.status !== 'new' && (
                    <button onClick={() => setStatus(m, 'new')} className="text-ivory/60 hover:text-ivory">Reopen</button>
                  )}
                  <button onClick={() => remove(m)} className="text-red-300 hover:text-red-200 flex items-center gap-1">
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
