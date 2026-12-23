import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, MessageCircle, Send } from 'lucide-react'
import { api } from '../api.js'
import { useStore } from '../store.jsx'
import { onSocket } from '../socket.js'

const clock = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
const dayLabel = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? 'Today' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) }
const Avatar = ({ name }) => <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-primary">{(name || '?')[0].toUpperCase()}</span>

export function Messages() {
  const { user, refreshUnread, notify } = useStore()
  const [sp, setSp] = useSearchParams(), active = sp.get('c')
  const [convs, setConvs] = useState(null), [thread, setThread] = useState(null), [msgs, setMsgs] = useState([]), [hasMore, setHasMore] = useState(false)
  const [text, setText] = useState(''), [sending, setSending] = useState(false)
  const bottom = useRef(), stick = useRef(true) // stick = scroll down when something new arrives (not when older messages are loaded)

  const loadList = useCallback(() => api('/chats').then((d) => setConvs(d.conversations)).catch((e) => { setConvs([]); notify(e.message) }), [notify])
  const markRead = useCallback((id) => api(`/chats/${id}/read`, { method: 'PUT' }).then(refreshUnread).catch(() => {}), [refreshUnread])
  const loadThread = useCallback((id) => api(`/chats/${id}/messages`).then((d) => { stick.current = true; setThread(d.conversation); setMsgs(d.messages); setHasMore(d.hasMore); markRead(id) }).catch((e) => { notify(e.message); setSp({}) }), [markRead, notify, setSp])

  useEffect(() => { loadList() }, [loadList])
  useEffect(() => { setThread(null); setMsgs([]); if (active) loadThread(active) }, [active, loadThread])
  useEffect(() => { if (stick.current) bottom.current?.scrollIntoView({ block: 'end' }) }, [msgs])

  // live updates; refs keep the handlers current without re-subscribing
  const live = useRef()
  live.current = ({ conversationId, message }) => {
    if (conversationId === active) {
      setMsgs((m) => (m.some((x) => x.id === message.id) ? m : [...m, message])); stick.current = true
      if (message.sender !== user.id) markRead(conversationId)
    }
    loadList()
  }
  useEffect(() => { const off1 = onSocket('chat:message', (d) => live.current(d)), off2 = onSocket('connect', () => { loadList(); if (active) loadThread(active) }); return () => { off1(); off2() } }, [active]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    const t = text.trim(); if (!t || sending) return
    setSending(true)
    try {
      const d = await api(`/chats/${active}/messages`, { method: 'POST', body: { text: t } })
      setText(''); stick.current = true; setMsgs((m) => (m.some((x) => x.id === d.message.id) ? m : [...m, d.message]))
    } catch (e) { notify(e.message) }
    setSending(false)
  }
  const older = async () => {
    const d = await api(`/chats/${active}/messages?before=${encodeURIComponent(msgs[0].createdAt)}`).catch((e) => { notify(e.message); return null })
    if (d) { stick.current = false; setMsgs((m) => [...d.messages, ...m]); setHasMore(d.hasMore) }
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold">Messages</h1>
      <div className="grid h-[72vh] overflow-hidden rounded-2xl bg-white shadow-card lg:grid-cols-[300px_1fr]">
        <aside className={`${active ? 'hidden lg:block' : ''} overflow-y-auto border-r border-slate-100`} aria-label="Conversations">
          {convs === null ? <p className="p-6 text-sm">Loading…</p> : convs.length === 0
            ? <div className="p-6 text-center text-sm"><MessageCircle className="mx-auto mb-2 text-slate-300" size={32} />{user.role === 'student' ? 'No chats yet. Open a property and tap "Chat with owner", or message someone on Room Partner.' : 'When a student messages you about a property, the chat will appear here.'}</div>
            : convs.map((c) => (
              <button key={c.id} onClick={() => setSp({ c: c.id })} className={`flex w-full items-center gap-3 border-b border-slate-50 p-4 text-left ${c.id === active ? 'bg-blue-50' : 'hover:bg-surface'}`}>
                <Avatar name={c.other.name} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2"><b className="truncate text-sm text-ink">{c.other.name}</b>{c.lastMessage && <span className="shrink-0 text-xs text-slate-500">{clock(c.lastMessage.at)}</span>}</span>
                  <span className="block truncate text-xs text-slate-500">{c.label}</span>
                  <span className={`block truncate text-sm ${c.unread ? 'font-semibold text-ink' : ''}`}>{c.lastMessage ? (c.lastMessage.mine ? 'You: ' : '') + c.lastMessage.text : 'No messages yet'}</span>
                </span>
                {c.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white" aria-label={`${c.unread} unread`}>{c.unread}</span>}
              </button>))}
        </aside>
        <section className={active ? 'grid min-h-0 grid-rows-[auto_1fr_auto]' : 'hidden items-center justify-center lg:flex'} aria-label="Chat">
          {!active ? <p className="p-6 text-center text-sm">Select a chat to start messaging.</p> : <>
            <header className="flex items-center gap-3 border-b border-slate-100 p-4">
              <button className="lg:hidden" onClick={() => setSp({})} aria-label="Back to chats"><ArrowLeft size={20} /></button>
              {thread && <><Avatar name={thread.other.name} /><div className="min-w-0"><b className="block truncate text-ink">{thread.other.name}</b>{thread.property ? <Link to={`/pgs/${thread.property.id}`} className="block truncate text-xs text-primary">{thread.property.title}</Link> : <span className="text-xs text-slate-500">{thread.label}</span>}</div></>}
            </header>
            <div className="min-h-0 space-y-2 overflow-y-auto bg-surface p-4" aria-live="polite">
              {hasMore && <button className="mx-auto block text-xs font-semibold text-primary" onClick={older}>Load earlier messages</button>}
              {msgs.length === 0 && thread && <p className="py-10 text-center text-sm">{user.role === 'student' ? 'Say hello and ask the owner about rooms, rent or visits.' : 'No messages yet.'}</p>}
              {msgs.map((m, i) => {
                const mine = m.sender === user.id, newDay = i === 0 || dayLabel(m.createdAt) !== dayLabel(msgs[i - 1].createdAt)
                return (
                  <div key={m.id}>
                    {newDay && <p className="my-2 text-center text-xs text-slate-500">{dayLabel(m.createdAt)}</p>}
                    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm ${mine ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-white text-ink shadow-card'}`}>{m.text}<span className={`mt-1 block text-right text-[10px] ${mine ? 'text-blue-100' : 'text-slate-400'}`}>{clock(m.createdAt)}</span></div>
                    </div>
                  </div>)
              })}
              <div ref={bottom} />
            </div>
            <form className="flex items-end gap-2 border-t border-slate-100 p-3" onSubmit={(e) => { e.preventDefault(); send() }}>
              <textarea className="input max-h-32 min-h-[44px] flex-1 resize-none" rows={1} maxLength={1000} placeholder="Type a message" aria-label="Message" value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
              <button className="btn-primary !px-4" disabled={sending || !text.trim()} aria-label="Send message"><Send size={18} /></button>
            </form>
          </>}
        </section>
      </div>
    </div>)
}
