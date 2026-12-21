import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, MessageSquare, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { fetchChatMessages, sendChatMessage } from '../api/chatApi.js';
import { extractApiError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatClockTime } from '../utils/cricketFormat.js';

export const FanChatCard = ({ matchId, incomingChat }) => {
  const { user, isAuthenticated } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const listRef = useRef(null);
  const seenIdsRef = useRef(new Set());

  useEffect(() => {
    let active = true;
    seenIdsRef.current = new Set();

    const load = async () => {
      try {
        const history = await fetchChatMessages(matchId, 50);
        if (!active) return;
        for (const m of history) seenIdsRef.current.add(m.id);
        setMessages(history);
      } catch {
        // Ignore transient fetch errors
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [matchId]);

  useEffect(() => {
    if (!incomingChat?.id || incomingChat.matchId !== matchId) return;
    if (seenIdsRef.current.has(incomingChat.id)) return;
    seenIdsRef.current.add(incomingChat.id);
    setMessages((prev) => [...prev, incomingChat].slice(-80));
  }, [incomingChat, matchId]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || cooldownSec > 0) return;

    setSending(true);
    setNotice(null);

    try {
      const res = await sendChatMessage(matchId, trimmed);
      setText('');

      if (res.moderation?.status === 'flagged') {
        setNotice({
          type: 'warn',
          text: `Sent with moderation note: ${res.moderation.reason || 'please keep chat respectful.'}`,
        });
      }
    } catch (err) {
      const status = err?.response?.status;
      const reason = err?.response?.data?.error?.details?.reason;
      const retryAfter = err?.response?.data?.error?.details?.retryAfterSeconds;

      if (status === 429) {
        setCooldownSec(retryAfter || 3);
        setNotice({
          type: 'rate',
          text: extractApiError(err, 'Rate limit reached (max 5 msgs / 10s).'),
        });
      } else if (status === 422) {
        setNotice({
          type: 'blocked',
          text: `Blocked by moderation${reason ? `: ${reason}` : '.'}`,
        });
      } else {
        setNotice({
          type: 'blocked',
          text: extractApiError(err, 'Failed to send message'),
        });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="flex flex-col rounded-2xl border border-pitch-border bg-pitch-card/90 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-pitch-border pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-sky-400" />
          <h2 className="text-base font-bold text-white">Fan Chat</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3 w-3" />
          AI Moderated • 5/10s
        </span>
      </div>

      {/* Messages feed */}
      <div
        ref={listRef}
        className="mt-3 max-h-72 min-h-44 space-y-2 overflow-y-auto pr-1"
      >
        {messages.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-700/80 px-4 text-center text-xs text-slate-400">
            No messages yet. Kick off the stadium banter!
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = user?.id === msg.userId;
            const isFlagged = msg.moderation?.status === 'flagged';
            return (
              <div
                key={msg.id}
                className={`rounded-xl border px-3 py-2 text-xs transition ${
                  isFlagged
                    ? 'border-amber-500/30 bg-amber-500/10'
                    : isMine
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-pitch-border/60 bg-pitch-surface/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-white">{msg.userName}</span>
                    {msg.userRole === 'admin' && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                        Admin
                      </span>
                    )}
                    {isFlagged && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Flagged
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">
                    {formatClockTime(msg.createdAt)}
                  </span>
                </div>
                <p className="mt-1 break-words text-[13px] leading-snug text-slate-200">
                  {msg.message}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Notices */}
      {notice && (
        <div
          className={`mt-2.5 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-xs ${
            notice.type === 'blocked'
              ? 'border-red-500/30 bg-red-500/10 text-red-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
          }`}
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Composer */}
      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="mt-3 space-y-1.5">
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                cooldownSec > 0
                  ? `Slow down — wait ${cooldownSec}s…`
                  : 'Cheer for your team…'
              }
              disabled={sending || cooldownSec > 0}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || cooldownSec > 0 || !text.trim()}
              aria-label="Send message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-500">
            <span>Respectful banter only</span>
            <span className="font-mono">{text.length}/300</span>
          </div>
        </form>
      ) : (
        <div className="mt-3 rounded-xl border border-dashed border-slate-700 bg-pitch-surface/60 p-3 text-center text-xs text-slate-400">
          <Link to="/login" className="font-semibold text-emerald-400 hover:text-emerald-300">
            Log in
          </Link>{' '}
          or{' '}
          <Link to="/signup" className="font-semibold text-emerald-400 hover:text-emerald-300">
            sign up
          </Link>{' '}
          to join live fan chat.
        </div>
      )}
    </section>
  );
};
