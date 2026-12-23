import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, MapPin, MessageCircle, Users } from 'lucide-react'
import { api } from '../api.js'
import { useStore } from '../store.jsx'
import { inr, roomOptions } from '../data.js'

const GENDER = { male: 'Male', female: 'Female', other: 'Other' }
const today = () => new Date().toISOString().slice(0, 10)
const date = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const Sel = ({ label, children, ...r }) => <label className="block text-sm font-medium text-ink">{label}<select className="input mt-1.5" {...r}>{children}</select></label>
const Chip = ({ children }) => <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-slate-700">{children}</span>

function PostCard({ p, onMessage, onClose, onDelete }) {
  return (
    <article className="rounded-2xl bg-white p-5 shadow-card">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-primary">{p.author.name[0]}</span>
        <div className="min-w-0 flex-1">
          <b className="flex items-center gap-1.5 text-ink">{p.mine ? 'Your post' : p.author.name}{p.author.verified && <span title="ID verified by PerfectSpace" className="inline-flex items-center gap-0.5 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700"><BadgeCheck size={12} />Verified</span>}</b>
          <span className="text-xs text-slate-500">{GENDER[p.myGender]} · wants {p.lookingFor === 'any' ? 'any' : p.lookingFor} partner</span>
        </div>
        <span className="text-right"><b className="block text-ink">{inr(p.budget)}</b><span className="text-xs text-slate-500">/month</span></span>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-sm"><MapPin size={14} className="shrink-0 text-slate-400" />{[p.area, p.city].filter(Boolean).join(', ')} · move-in {date(p.moveInDate)}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Chip>{p.occupation === 'student' ? 'Student' : 'Working'}</Chip>
        {p.roomType !== 'any' && <Chip>{p.roomType}</Chip>}
        {p.food !== 'any' && <Chip>{p.food === 'veg' ? 'Vegetarian' : 'Non-veg'}</Chip>}
        <Chip>{p.smoker ? 'Smoker' : 'Non-smoker'}</Chip>
        {p.sleep !== 'flexible' && <Chip>{p.sleep === 'early' ? 'Early bird' : 'Night owl'}</Chip>}
      </div>
      {p.about && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700">{p.about}</p>}
      <div className="mt-4 flex gap-2">
        {p.mine ? <><button className="btn-outline !py-2" onClick={() => onClose(p)}>Close post</button><button className="btn-outline !py-2 !text-red-600" onClick={() => onDelete(p)}>Delete</button></>
          : <button className="btn-primary !py-2" onClick={() => onMessage(p)}><MessageCircle size={16} />Message</button>}
      </div>
    </article>)
}

function PostForm({ onDone }) {
  const { notify } = useStore()
  const [f, setF] = useState({ myGender: 'male', lookingFor: 'any', city: '', area: '', budget: '', moveInDate: '', roomType: 'any', occupation: 'student', food: 'any', smoker: false, sleep: 'flexible', about: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api('/partners', { method: 'POST', body: { ...f, budget: Number(f.budget) } }); notify('Your post is live for 45 days'); onDone() } catch (err) { notify(err.message) }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl bg-white p-6 shadow-card sm:grid-cols-2">
      <Sel label="I am" value={f.myGender} onChange={set('myGender')}>{Object.entries(GENDER).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Sel>
      <Sel label="Looking for a partner who is" value={f.lookingFor} onChange={set('lookingFor')}><option value="any">Any</option><option value="male">Male</option><option value="female">Female</option></Sel>
      <label className="block text-sm font-medium text-ink">City<input className="input mt-1.5" required maxLength={60} value={f.city} onChange={set('city')} /></label>
      <label className="block text-sm font-medium text-ink">Area / sector (optional)<input className="input mt-1.5" maxLength={80} value={f.area} onChange={set('area')} /></label>
      <label className="block text-sm font-medium text-ink">My budget per month (₹)<input className="input mt-1.5" type="number" required min={1000} max={100000} step={100} value={f.budget} onChange={set('budget')} /></label>
      <label className="block text-sm font-medium text-ink">Move-in date<input className="input mt-1.5" type="date" required min={today()} value={f.moveInDate} onChange={set('moveInDate')} /></label>
      <Sel label="Room type" value={f.roomType} onChange={set('roomType')}><option value="any">Any</option>{roomOptions.map((r) => <option key={r}>{r}</option>)}</Sel>
      <Sel label="I am a" value={f.occupation} onChange={set('occupation')}><option value="student">Student</option><option value="working">Working professional</option></Sel>
      <Sel label="Food" value={f.food} onChange={set('food')}><option value="any">No preference</option><option value="veg">Vegetarian</option><option value="nonveg">Non-veg</option></Sel>
      <Sel label="Sleep schedule" value={f.sleep} onChange={set('sleep')}><option value="flexible">Flexible</option><option value="early">Early bird</option><option value="late">Night owl</option></Sel>
      <label className="flex items-center gap-2 text-sm font-medium text-ink sm:col-span-2"><input type="checkbox" checked={f.smoker} onChange={set('smoker')} />I smoke</label>
      <label className="block text-sm font-medium text-ink sm:col-span-2">About me and what I want in a partner
        <textarea className="input mt-1.5 min-h-24" maxLength={500} value={f.about} onChange={set('about')} />
        <span className="mt-1 block text-xs text-slate-500">Please do not write phone numbers, emails or links. Interested people will message you here.</span></label>
      <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? 'Posting…' : 'Post for 45 days'}</button>
    </form>)
}

export default function PartnerPage() {
  const { user, notify, ready } = useStore(), nav = useNavigate()
  const [f, setF] = useState({ where: '', gender: '', occupation: '', food: '', smoker: '', roomType: '', maxBudget: '' })
  const [posts, setPosts] = useState(null), [mineList, setMineList] = useState([]), [showForm, setShowForm] = useState(false)
  const student = user?.role === 'student', verified = user?.verification?.status === 'verified'
  const load = useCallback(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString()
    api('/partners?' + qs).then((d) => setPosts(d.posts.filter((p) => !p.mine))).catch((e) => { setPosts([]); notify(e.message) })
    api('/partners/mine').then((d) => setMineList(d.posts.filter((p) => p.status === 'active'))).catch(() => {})
  }, [f, notify])
  useEffect(() => { if (!student) return; const t = setTimeout(load, 300); return () => clearTimeout(t) }, [student, load]) // wait a moment while typing
  const message = async (p) => { try { const d = await api(`/partners/${p.id}/chat`, { method: 'POST' }); nav('/dashboard/messages?c=' + d.id) } catch (e) { notify(e.message) } }
  const closePost = async (p) => { try { await api(`/partners/${p.id}/close`, { method: 'PUT' }); notify('Post closed'); load() } catch (e) { notify(e.message) } }
  const delPost = async (p) => { if (!window.confirm('Delete this post?')) return; try { await api(`/partners/${p.id}`, { method: 'DELETE' }); notify('Post deleted'); load() } catch (e) { notify(e.message) } }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  return (
    <div className="container-x py-10">
      <h1 className="flex items-center gap-2 text-3xl font-extrabold"><Users />Find a room partner</h1>
      <p className="mt-1 max-w-2xl text-sm">Share a room and split the rent. Post what you need or message students who are already looking. You chat inside PerfectSpace, so your phone number stays private.</p>
      {ready && !user && <div className="mt-8 rounded-2xl bg-white p-8 text-center shadow-card"><p>Please log in with a student account to see room-partner posts.</p><div className="mt-4 flex justify-center gap-3"><Link to="/login" className="btn-primary">Log in</Link><Link to="/register" className="btn-outline">Create account</Link></div></div>}
      {user && !student && <p className="mt-8 rounded-2xl bg-white p-8 text-center shadow-card">Room partner finder is for student accounts.</p>}
      {student && <>
        {!verified && <Link to="/dashboard/verification" className="mt-6 block rounded-2xl bg-amber-50 p-4 text-sm text-amber-900"><b>Verify your ID to post or message.</b> It keeps everyone here safe, and verified students get a Verified badge. Tap to upload your ID.</Link>}
        <section className="mt-6">
          {mineList.length > 0 ? <div className="max-w-xl"><PostCard p={mineList[0]} onClose={closePost} onDelete={delPost} /></div>
            : showForm ? <PostForm onDone={() => { setShowForm(false); load() }} /> : <button className="btn-primary" onClick={() => setShowForm(true)}>Post what I am looking for</button>}
        </section>
        <section className="mt-10 grid gap-3 rounded-2xl bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4" aria-label="Filters">
          <label className="block text-sm font-medium text-ink sm:col-span-2">Area or city<input className="input mt-1.5" placeholder="e.g. sector 62 noida" value={f.where} onChange={set('where')} /></label>
          <Sel label="Partner is" value={f.gender} onChange={set('gender')}><option value="">Any</option><option value="male">Male</option><option value="female">Female</option></Sel>
          <label className="block text-sm font-medium text-ink">Max budget (₹)<input className="input mt-1.5" type="number" min={0} step={500} value={f.maxBudget} onChange={set('maxBudget')} /></label>
          <Sel label="Room type" value={f.roomType} onChange={set('roomType')}><option value="">Any</option>{roomOptions.map((r) => <option key={r}>{r}</option>)}</Sel>
          <Sel label="Occupation" value={f.occupation} onChange={set('occupation')}><option value="">Any</option><option value="student">Student</option><option value="working">Working</option></Sel>
          <Sel label="Food" value={f.food} onChange={set('food')}><option value="">Any</option><option value="veg">Vegetarian</option><option value="nonveg">Non-veg</option></Sel>
          <Sel label="Smoking" value={f.smoker} onChange={set('smoker')}><option value="">Any</option><option value="no">Non-smoker only</option></Sel>
        </section>
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {posts === null ? <p>Loading…</p> : posts.length === 0 ? <p className="md:col-span-2 lg:col-span-3">No posts match yet. Try fewer filters, or post what you need so others can find you.</p>
            : posts.map((p) => <PostCard key={p.id} p={p} onMessage={message} />)}
        </div>
      </>}
    </div>)
}
