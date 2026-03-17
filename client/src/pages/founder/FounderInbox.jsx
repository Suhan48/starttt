import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const STATUS_COLORS = {
  pending:           { bg: 'rgba(99,102,241,0.1)',  color: '#6366f1', label: '⏳ Pending' },
  accepted:          { bg: 'rgba(16,185,129,0.1)',  color: '#10b981', label: '✅ Accepted' },
  rejected:          { bg: 'rgba(239,68,68,0.1)',   color: '#ef4444', label: '❌ Rejected' },
  slots_proposed:    { bg: 'rgba(245,158,11,0.1)',  color: '#f59e0b', label: '📅 Pick a Slot' },
  meeting_confirmed: { bg: 'rgba(59,130,246,0.1)',  color: '#3b82f6', label: '🎉 Meeting Set' },
};

function fmt(iso) {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function FounderInbox() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [responding, setResponding] = useState(null);
  const [confirming, setConfirming] = useState(null);

  useEffect(() => {
    if (!user || user.role !== 'founder') { navigate('/founder/login'); return; }
    api.get('/connections/incoming')
      .then(({ data }) => setConnections(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  const respond = async (id, status) => {
    setResponding(id);
    try {
      await api.put(`/connections/${id}/respond`, { status });
      setConnections(prev => prev.map(c => c._id === id ? { ...c, status } : c));
    } catch (err) { alert(err.response?.data?.message || 'Failed'); }
    finally { setResponding(null); }
  };

  const confirmSlot = async (connId, slot) => {
    setConfirming(connId);
    try {
      await api.post(`/connections/${connId}/confirm-slot`, { slot });
      setConnections(prev => prev.map(c =>
        c._id === connId ? { ...c, status: 'meeting_confirmed', confirmedSlot: slot } : c
      ));
    } catch (err) { alert(err.response?.data?.message || 'Failed to confirm slot'); }
    finally { setConfirming(null); }
  };

  const pending       = connections.filter(c => c.status === 'pending');
  const slotsWaiting  = connections.filter(c => c.status === 'slots_proposed');
  const others        = connections.filter(c => !['pending', 'slots_proposed'].includes(c.status));

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '32px 24px' }}>
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>

        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #6366f1, #10b981)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '26px' }}>📬</div>
              <div>
                <h1 style={{ fontSize: '26px', fontWeight: 800 }}>Investor Inbox</h1>
                <p style={{ color: 'var(--muted)', fontSize: '14px' }}>Investors matched by AI who want to connect with you</p>
              </div>
            </div>
            <button onClick={() => navigate('/founder/dashboard')} className="btn btn-outline" style={{ fontSize: '13px', padding: '8px 14px' }}>← Dashboard</button>
          </div>
        </motion.div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '28px' }}>
          {[
            { label: 'Pending',      value: pending.length,                                              color: '#6366f1' },
            { label: 'Pick a Slot',  value: slotsWaiting.length,                                         color: '#f59e0b' },
            { label: 'Accepted',     value: connections.filter(c => c.status === 'accepted').length,     color: '#10b981' },
            { label: 'Meetings Set', value: connections.filter(c => c.status === 'meeting_confirmed').length, color: '#3b82f6' },
          ].map((s, i) => (
            <div key={i} className="card" style={{ textAlign: 'center', borderColor: `${s.color}33` }}>
              <div style={{ fontSize: '24px', fontWeight: 800, color: s.color }}>{s.value}</div>
              <div style={{ color: 'var(--muted)', fontSize: '12px' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px', color: 'var(--muted)' }}>
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>📬</div>
            <p>Loading investor requests...</p>
          </div>
        ) : connections.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '60px' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🤖</div>
            <h3 style={{ fontWeight: 700, marginBottom: '8px' }}>No investor requests yet</h3>
            <p style={{ color: 'var(--muted)', fontSize: '14px', marginBottom: '20px' }}>Make your profile live and run AI matchmaking.</p>
            <button onClick={() => navigate('/founder/startup-profile')} className="btn btn-primary">Go Live →</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {slotsWaiting.length > 0 && (
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#f59e0b', marginBottom: '-8px' }}>
                📅 {slotsWaiting.length} slot proposal{slotsWaiting.length > 1 ? 's' : ''} waiting for your pick
              </div>
            )}
            {pending.length > 0 && (
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#6366f1', marginBottom: '-8px' }}>
                ⏳ {pending.length} pending request{pending.length > 1 ? 's' : ''}
              </div>
            )}

            {[...slotsWaiting, ...pending, ...others].map((conn, i) => {
              const inv = conn.investor;
              const st = STATUS_COLORS[conn.status] || STATUS_COLORS.pending;
              const isOpen = expanded === conn._id;

              return (
                <motion.div key={conn._id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="card"
                  style={{ borderColor: conn.status === 'slots_proposed' ? '#f59e0b44' : conn.status === 'pending' ? '#6366f133' : conn.status === 'meeting_confirmed' ? '#3b82f633' : 'var(--border)', cursor: 'pointer' }}
                  onClick={() => setExpanded(isOpen ? null : conn._id)}>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start', flex: 1 }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'linear-gradient(135deg, #10b981, #059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '18px', flexShrink: 0 }}>
                        {inv.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 700, fontSize: '16px' }}>{inv.name}</span>
                          {inv.designation && <span style={{ color: 'var(--muted)', fontSize: '13px' }}>{inv.designation}</span>}
                          {inv.currentCompany && <span className="badge badge-blue">{inv.currentCompany}</span>}
                        </div>
                        {conn.matchScore > 0 && (
                          <span style={{ fontSize: '12px', color: conn.matchScore >= 80 ? '#10b981' : '#f59e0b', fontWeight: 600 }}>
                            🎯 {conn.matchScore}% AI Match Score
                          </span>
                        )}
                        {conn.status === 'meeting_confirmed' && conn.confirmedSlot && (
                          <p style={{ fontSize: '12px', color: '#3b82f6', fontWeight: 600, marginTop: '4px' }}>
                            🗓 {fmt(conn.confirmedSlot)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '12px', padding: '4px 10px', borderRadius: '8px', background: st.bg, color: st.color, fontWeight: 600 }}>{st.label}</span>
                      <span style={{ color: 'var(--muted)', fontSize: '18px' }}>{isOpen ? '▲' : '▼'}</span>
                    </div>
                  </div>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                        style={{ overflow: 'hidden', marginTop: '20px', paddingTop: '20px', borderTop: '1px solid var(--border)' }}>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                          <div>
                            <h4 style={{ fontWeight: 700, marginBottom: '10px', fontSize: '14px', color: 'var(--accent)' }}>👤 Investor Profile</h4>
                            {inv.bio && <p style={{ color: 'var(--muted)', fontSize: '13px', lineHeight: '1.6', marginBottom: '10px' }}>{inv.bio}</p>}
                            {inv.linkedIn && <a href={inv.linkedIn} target="_blank" rel="noreferrer" style={{ color: '#6366f1', fontSize: '13px', textDecoration: 'none' }}>🔗 LinkedIn</a>}
                          </div>
                          <div>
                            <h4 style={{ fontWeight: 700, marginBottom: '10px', fontSize: '14px', color: '#10b981' }}>💼 Investment Focus</h4>
                            {inv.interestedDomains?.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '8px' }}>
                                {inv.interestedDomains.map(d => <span key={d} className="badge badge-blue">{d}</span>)}
                              </div>
                            )}
                            {inv.preferredTicketSize?.min && (
                              <p style={{ fontSize: '13px', color: 'var(--green)' }}>
                                💰 ${Number(inv.preferredTicketSize.min).toLocaleString()} – ${Number(inv.preferredTicketSize.max).toLocaleString()}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Slot picker */}
                        {conn.status === 'slots_proposed' && conn.meetingSlots?.length > 0 && (
                          <div style={{ marginBottom: '16px' }}>
                            <h4 style={{ fontWeight: 700, marginBottom: '10px', fontSize: '14px', color: '#f59e0b' }}>📅 Pick a Meeting Slot</h4>
                            <p style={{ color: 'var(--muted)', fontSize: '13px', marginBottom: '10px' }}>{inv.name} is available at these times. Choose one:</p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {conn.meetingSlots.map((slot, si) => (
                                <button key={si}
                                  onClick={(e) => { e.stopPropagation(); confirmSlot(conn._id, slot); }}
                                  disabled={confirming === conn._id}
                                  style={{ padding: '12px 16px', borderRadius: '10px', border: '1px solid #f59e0b44', background: 'rgba(245,158,11,0.06)', color: 'var(--text)', fontSize: '14px', fontWeight: 600, cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(245,158,11,0.15)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(245,158,11,0.06)'}>
                                  <span>🗓 {fmt(slot)}</span>
                                  <span style={{ color: '#f59e0b', fontSize: '12px', fontWeight: 700 }}>
                                    {confirming === conn._id ? '...' : 'Confirm →'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Pending actions */}
                        {conn.status === 'pending' && (
                          <div style={{ display: 'flex', gap: '10px' }}>
                            <button onClick={(e) => { e.stopPropagation(); respond(conn._id, 'accepted'); }} disabled={responding === conn._id}
                              className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', padding: '12px' }}>
                              ✅ Accept & Connect
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); respond(conn._id, 'rejected'); }} disabled={responding === conn._id}
                              className="btn btn-outline" style={{ padding: '12px 20px', justifyContent: 'center', borderColor: '#ef4444', color: '#ef4444' }}>
                              ❌ Pass
                            </button>
                          </div>
                        )}

                        {conn.status === 'accepted' && (
                          <div style={{ background: 'rgba(16,185,129,0.08)', borderRadius: '10px', padding: '14px', textAlign: 'center' }}>
                            <p style={{ color: '#10b981', fontWeight: 600, fontSize: '14px' }}>
                              ✅ Connected! Waiting for investor to propose meeting slots.
                            </p>
                          </div>
                        )}

                        {conn.status === 'meeting_confirmed' && (
                          <div style={{ background: 'rgba(59,130,246,0.08)', borderRadius: '10px', padding: '16px', textAlign: 'center' }}>
                            <p style={{ fontSize: '24px', marginBottom: '6px' }}>🎉</p>
                            <p style={{ color: '#3b82f6', fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>Meeting Confirmed!</p>
                            <p style={{ color: 'var(--muted)', fontSize: '13px' }}>{fmt(conn.confirmedSlot)}</p>
                            <p style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '6px' }}>Contact {inv.name} at {inv.email}</p>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
