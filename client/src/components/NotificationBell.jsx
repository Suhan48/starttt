import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const TYPE_ICON = {
  high_match: '🔥', investor_interested: '💼', founder_accepted: '✅',
  meeting_slots_proposed: '📅', meeting_confirmed: '🎉', investor_passed: '❌',
};
const TYPE_COLOR = {
  high_match: '#f59e0b', investor_interested: '#6366f1', founder_accepted: '#10b981',
  meeting_slots_proposed: '#f59e0b', meeting_confirmed: '#3b82f6', investor_passed: '#ef4444',
};

function fmt(iso) {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

// Generates next N days as date options
function getDateOptions(n = 14) {
  const opts = [];
  for (let i = 1; i <= n; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const val = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    opts.push({ val, label });
  }
  return opts;
}

const TIME_OPTIONS = [
  '09:00','09:30','10:00','10:30','11:00','11:30',
  '12:00','12:30','13:00','13:30','14:00','14:30',
  '15:00','15:30','16:00','16:30','17:00','17:30',
  '18:00','18:30','19:00','19:30','20:00',
];

function SlotPicker({ index, value, onChange }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const dateOpts = getDateOptions(14);
  const selectStyle = {
    flex: 1, padding: '7px 8px', borderRadius: '6px',
    border: '1px solid var(--border)', background: 'var(--bg)',
    color: 'var(--text)', fontSize: '12px', cursor: 'pointer',
  };
  const handleDate = (d) => { setDate(d); if (time) onChange(`${d}T${time}`); else onChange(''); };
  const handleTime = (t) => { setTime(t); if (date) onChange(`${date}T${t}`); else onChange(''); };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <span style={{ fontSize: '11px', color: 'var(--muted)', minWidth: '16px', fontWeight: 700 }}>{index + 1}.</span>
      <select value={date} onChange={e => handleDate(e.target.value)} style={selectStyle}>
        <option value="">📅 Pick date</option>
        {dateOpts.map(o => <option key={o.val} value={o.val}>{o.label}</option>)}
      </select>
      <select value={time} onChange={e => handleTime(e.target.value)} style={selectStyle}>
        <option value="">🕐 Pick time</option>
        {TIME_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
      {date && time && <span style={{ fontSize: '14px' }}>✅</span>}
    </div>
  );
}

// Sub-component: investor proposes 3 slots inline
function ProposeSlots({ notifId, connId: initialConnId, startupId, onDone }) {
  const [slots, setSlots] = useState(['', '', '']);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [resolvedConnId, setResolvedConnId] = useState(initialConnId || null);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    if (resolvedConnId || !startupId) return;
    setResolving(true);
    api.get('/connections/my-requests')
      .then(({ data }) => {
        const match = data.find(c =>
          (c.startup?._id === startupId || c.startup === startupId) &&
          ['accepted', 'slots_proposed', 'meeting_confirmed'].includes(c.status)
        );
        if (match) setResolvedConnId(match._id);
      })
      .catch(() => {})
      .finally(() => setResolving(false));
  }, [resolvedConnId, startupId]);

  const updateSlot = (i, val) => setSlots(prev => prev.map((x, xi) => xi === i ? val : x));

  const send = async (e) => {
    e.stopPropagation();
    if (slots.some(s => !s || s.length < 16)) {
      alert('Please select a date AND time for all 3 slots');
      return;
    }
    if (!resolvedConnId) { alert('Could not find connection. Please refresh.'); return; }
    setSending(true);
    try {
      await api.post(`/connections/${resolvedConnId}/propose-slots`, { slots });
      await api.post(`/notifications/${notifId}/action`, { action: 'slots_sent' });
      onDone();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send slots');
    } finally { setSending(false); }
  };

  if (resolving) return (
    <div style={{ marginTop: '8px', padding: '8px', borderRadius: '8px', background: 'rgba(99,102,241,0.08)', fontSize: '11px', color: 'var(--muted)' }}>
      Loading connection...
    </div>
  );

  if (!resolvedConnId) return (
    <div style={{ marginTop: '8px', padding: '8px', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', fontSize: '11px', color: '#ef4444' }}>
      Connection not found — go to Inbox to propose slots.
    </div>
  );

  return (
    <div style={{ marginTop: '10px' }} onClick={e => e.stopPropagation()}>
      {!open ? (
        <button onClick={(e) => { e.stopPropagation(); setOpen(true); }}
          style={{ width: '100%', padding: '10px', borderRadius: '8px', border: 'none', background: '#3b82f6', color: 'white', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
          📅 Propose 3 Meeting Slots
        </button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <p style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600, margin: '0 0 2px' }}>
            Pick a date and time for each slot:
          </p>
          {slots.map((s, i) => (
            <SlotPicker key={i} index={i} value={s} onChange={val => updateSlot(i, val)} />
          ))}
          <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
            <button onClick={send} disabled={sending}
              style={{ flex: 1, padding: '9px', borderRadius: '7px', border: 'none', background: slots.every(s => s.length >= 16) ? '#3b82f6' : '#64748b', color: 'white', fontWeight: 700, fontSize: '12px', cursor: 'pointer', opacity: sending ? 0.6 : 1 }}>
              {sending ? 'Sending...' : 'Send Slots →'}
            </button>
            <button onClick={(e) => { e.stopPropagation(); setOpen(false); }}
              style={{ padding: '9px 12px', borderRadius: '7px', border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', fontSize: '12px', cursor: 'pointer' }}>✕</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [acting, setActing] = useState(null);
  const ref = useRef(null);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const [n, u] = await Promise.all([api.get('/notifications'), api.get('/notifications/unread-count')]);
      setNotifications(n.data);
      setUnread(u.data.count);
    } catch {}
  };

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n));
      setUnread(c => Math.max(0, c - 1));
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnread(0);
    } catch {}
  };

  const handleAction = async (e, notifId, action) => {
    e.stopPropagation();
    setActing(notifId + action);
    try {
      await api.post(`/notifications/${notifId}/action`, { action });
      setNotifications(prev => prev.map(n => n._id === notifId ? { ...n, actionTaken: action, read: true } : n));
      setUnread(c => Math.max(0, c - 1));
    } catch (err) { alert(err.response?.data?.message || 'Action failed'); }
    finally { setActing(null); }
  };

  const handleConfirmSlot = async (e, notifId, connId, slot) => {
    e.stopPropagation();
    setActing(notifId + 'slot');
    try {
      await api.post(`/connections/${connId}/confirm-slot`, { slot });
      setNotifications(prev => prev.map(n => n._id === notifId ? { ...n, actionTaken: 'slot_confirmed', read: true } : n));
      setUnread(c => Math.max(0, c - 1));
      await load();
    } catch (err) { alert(err.response?.data?.message || 'Failed to confirm slot'); }
    finally { setActing(null); }
  };

  const timeAgo = (date) => {
    const diff = Date.now() - new Date(date).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen(o => !o)}
        style={{ position: 'relative', background: open ? 'rgba(99,102,241,0.15)' : 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '6px', transition: 'all 0.2s' }}>
        🔔
        {unread > 0 && (
          <span style={{ position: 'absolute', top: '-6px', right: '-6px', background: '#ef4444', color: 'white', borderRadius: '50%', minWidth: '18px', height: '18px', fontSize: '10px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 3px' }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.97 }} transition={{ duration: 0.15 }}
            style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: '420px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '16px', boxShadow: '0 20px 60px rgba(0,0,0,0.4)', zIndex: 1000, overflow: 'hidden' }}>

            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontWeight: 800, fontSize: '15px' }}>Notifications</span>
                {unread > 0 && <span style={{ marginLeft: '8px', background: '#ef4444', color: 'white', borderRadius: '10px', padding: '2px 8px', fontSize: '11px', fontWeight: 700 }}>{unread} new</span>}
              </div>
              {unread > 0 && <button onClick={markAllRead} style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}>Mark all read</button>}
            </div>

            <div style={{ maxHeight: '540px', overflowY: 'auto' }}>
              {notifications.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>
                  <div style={{ fontSize: '32px', marginBottom: '8px' }}>🔔</div>
                  <p style={{ fontSize: '13px' }}>No notifications yet</p>
                </div>
              ) : notifications.map((n) => (
                <div key={n._id}
                  style={{ borderBottom: '1px solid var(--border)', background: n.read ? 'transparent' : 'rgba(99,102,241,0.05)', cursor: 'pointer' }}
                  onClick={() => { if (!n.read) markRead(n._id); setExpanded(expanded === n._id ? null : n._id); }}>

                  <div style={{ padding: '14px 20px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: `${TYPE_COLOR[n.type]}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', flexShrink: 0 }}>
                      {TYPE_ICON[n.type]}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <p style={{ fontWeight: n.read ? 500 : 700, fontSize: '13px', lineHeight: '1.4', margin: 0 }}>{n.title}</p>
                        {!n.read && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: TYPE_COLOR[n.type], flexShrink: 0, marginTop: '4px' }} />}
                      </div>
                      <p style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px', lineHeight: '1.5' }}>{n.message}</p>
                      <p style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '6px' }}>{timeAgo(n.createdAt)}</p>
                      {n.actionTaken === 'accepted' && <span style={{ display: 'inline-block', marginTop: '6px', fontSize: '11px', padding: '2px 8px', borderRadius: '6px', background: 'rgba(16,185,129,0.15)', color: '#10b981', fontWeight: 700 }}>✅ Request sent to founder</span>}
                      {n.actionTaken === 'passed' && <span style={{ display: 'inline-block', marginTop: '6px', fontSize: '11px', padding: '2px 8px', borderRadius: '6px', background: 'rgba(239,68,68,0.1)', color: '#ef4444', fontWeight: 700 }}>❌ Passed</span>}
                      {n.actionTaken === 'slots_sent' && <span style={{ display: 'inline-block', marginTop: '6px', fontSize: '11px', padding: '2px 8px', borderRadius: '6px', background: 'rgba(59,130,246,0.1)', color: '#3b82f6', fontWeight: 700 }}>📅 Slots sent — waiting for founder</span>}
                      {n.actionTaken === 'slot_confirmed' && <span style={{ display: 'inline-block', marginTop: '6px', fontSize: '11px', padding: '2px 8px', borderRadius: '6px', background: 'rgba(59,130,246,0.1)', color: '#3b82f6', fontWeight: 700 }}>✅ Slot confirmed!</span>}
                    </div>
                  </div>

                  <AnimatePresence>
                    {expanded === n._id && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                        style={{ overflow: 'hidden', background: 'var(--bg2)', borderTop: `2px solid ${TYPE_COLOR[n.type]}44` }}>
                        <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>

                          {/* Meta rows */}
                          {n.meta?.companyName && <MetaRow label="Company" value={n.meta.companyName} />}
                          {n.meta?.domain && <MetaRow label="Domain" value={n.meta.domain} />}
                          {n.meta?.matchScore && <MetaRow label="Match Score" value={`${n.meta.matchScore}%`} highlight />}
                          {n.meta?.fundingAsk && <MetaRow label="Funding Ask" value={`$${Number(n.meta.fundingAsk).toLocaleString()}`} />}
                          {n.meta?.founderName && <MetaRow label="Founder" value={n.meta.founderName} />}
                          {n.meta?.founderEmail && <MetaRow label="Contact" value={n.meta.founderEmail} />}
                          {n.meta?.investorName && <MetaRow label="Investor" value={n.meta.investorName} />}
                          {n.meta?.currentCompany && <MetaRow label="Firm" value={n.meta.currentCompany} />}
                          {n.meta?.pitchDescription && (
                            <div style={{ padding: '10px', background: 'var(--bg)', borderRadius: '8px', borderLeft: `3px solid ${TYPE_COLOR[n.type]}` }}>
                              <p style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: '1.6' }}>{n.meta.pitchDescription}</p>
                            </div>
                          )}
                          {n.meta?.matchReasons?.length > 0 && n.meta.matchReasons.slice(0, 3).map((r, i) => (
                            <p key={i} style={{ fontSize: '11px', color: r.startsWith('✅') ? '#10b981' : '#f59e0b', marginBottom: '2px' }}>{r}</p>
                          ))}

                          {/* ── high_match: Accept / Pass ── */}
                          {n.type === 'high_match' && !n.actionTaken && (
                            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }} onClick={e => e.stopPropagation()}>
                              <button onClick={(e) => handleAction(e, n._id, 'accept')} disabled={acting === n._id + 'accept'}
                                style={{ flex: 1, padding: '9px', borderRadius: '8px', border: 'none', background: '#10b981', color: 'white', fontWeight: 700, fontSize: '12px', cursor: 'pointer', opacity: acting === n._id + 'accept' ? 0.6 : 1 }}>
                                {acting === n._id + 'accept' ? '...' : '✅ Accept & Connect'}
                              </button>
                              <button onClick={(e) => handleAction(e, n._id, 'pass')} disabled={acting === n._id + 'pass'}
                                style={{ flex: 1, padding: '9px', borderRadius: '8px', border: '1px solid #ef4444', background: 'transparent', color: '#ef4444', fontWeight: 700, fontSize: '12px', cursor: 'pointer', opacity: acting === n._id + 'pass' ? 0.6 : 1 }}>
                                {acting === n._id + 'pass' ? '...' : '❌ Pass'}
                              </button>
                            </div>
                          )}

                          {/* ── investor_interested: founder goes to inbox ── */}
                          {n.type === 'investor_interested' && (
                            <button onClick={(e) => { e.stopPropagation(); setOpen(false); navigate('/founder/inbox'); }}
                              style={{ marginTop: '4px', padding: '9px', borderRadius: '8px', border: 'none', background: '#6366f1', color: 'white', fontWeight: 700, fontSize: '12px', cursor: 'pointer', width: '100%' }}>
                              📬 Go to Inbox to Respond
                            </button>
                          )}

                          {/* ── founder_accepted: investor proposes slots ── */}
                          {n.type === 'founder_accepted' && !n.actionTaken && (
                            <ProposeSlots notifId={n._id} connId={n.meta?.connectionId} startupId={n.startupId?.toString() || n.meta?.startupId?.toString()} onDone={load} />
                          )}

                          {/* ── meeting_slots_proposed: founder picks a slot ── */}
                          {n.type === 'meeting_slots_proposed' && !n.actionTaken && n.meta?.slots?.length > 0 && (
                            <div style={{ marginTop: '4px' }} onClick={e => e.stopPropagation()}>
                              <p style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600, marginBottom: '8px' }}>Pick a slot:</p>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {n.meta.slots.map((slot, si) => (
                                  <button key={si}
                                    onClick={(e) => handleConfirmSlot(e, n._id, n.meta.connectionId, slot)}
                                    disabled={acting === n._id + 'slot'}
                                    style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #f59e0b55', background: 'rgba(245,158,11,0.07)', color: 'var(--text)', fontSize: '13px', fontWeight: 600, cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span>🗓 {fmt(slot)}</span>
                                    <span style={{ color: '#f59e0b', fontSize: '12px' }}>{acting === n._id + 'slot' ? '...' : 'Confirm →'}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                          {n.type === 'meeting_slots_proposed' && n.actionTaken === 'slot_confirmed' && (
                            <div style={{ marginTop: '4px', padding: '10px', borderRadius: '8px', background: 'rgba(59,130,246,0.1)', textAlign: 'center' }}>
                              <p style={{ fontSize: '12px', color: '#3b82f6', fontWeight: 600 }}>✅ Slot confirmed! Check your meeting notification.</p>
                            </div>
                          )}

                          {/* ── meeting_confirmed: show the time ── */}
                          {n.type === 'meeting_confirmed' && (
                            <div style={{ marginTop: '4px', padding: '14px', borderRadius: '10px', background: 'rgba(59,130,246,0.1)', textAlign: 'center' }}>
                              <p style={{ fontSize: '20px', marginBottom: '6px' }}>🎉</p>
                              <p style={{ fontSize: '14px', color: '#3b82f6', fontWeight: 800, marginBottom: '4px' }}>{n.meta?.formattedSlot}</p>
                              {n.meta?.founderEmail && <p style={{ fontSize: '11px', color: 'var(--muted)' }}>Contact: {n.meta.founderEmail}</p>}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MetaRow({ label, value, highlight }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
      <span style={{ color: 'var(--muted)' }}>{label}</span>
      <span style={{ fontWeight: highlight ? 800 : 600, color: highlight ? '#10b981' : 'var(--text)' }}>{value}</span>
    </div>
  );
}
