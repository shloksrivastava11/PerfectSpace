import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { api } from '../api.js'
const Shell = ({ title, sub, children }) => (
  <div className="container-x grid min-h-[70vh] place-items-center py-12"><div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-card">
    <h1 className="text-2xl font-extrabold">{title}</h1><p className="mt-1 text-sm">{sub}</p><div className="mt-6">{children}</div></div></div>)
const Field = ({ label, error, ...r }) => (<label className="mb-4 block text-sm font-medium text-ink">{label}<input className="input mt-1.5" {...r} />{error && <span className="mt-1 block text-xs text-red-600">{error}</span>}</label>)

// seconds left before another OTP can be requested
function useCountdown() {
  const [n, setN] = useState(0)
  useEffect(() => { if (n <= 0) return; const t = setTimeout(() => setN(n - 1), 1000); return () => clearTimeout(t) }, [n])
  return [n, setN]
}
const OtpInput = (props) => <Field label="6-digit OTP from your email" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} title="6-digit OTP" required {...props} />
export function Login() {
  const { login, notify } = useStore(), nav = useNavigate()
  const [f, setF] = useState({ email: '', password: '' })
  const submit = async (e) => { e.preventDefault(); try { const u = await login(f.email, f.password); notify('Welcome back'); nav(u.role === 'student' ? '/' : '/dashboard') } catch (err) { notify(err.message) } }
  return <Shell title="Welcome back" sub="Log in to save properties and send booking requests.">
    <form onSubmit={submit}>
      <Field label="Email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <Field label="Password" type="password" required minLength={6} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      <Link to="/forgot-password" className="mb-5 block text-right text-sm font-semibold text-primary">Forgot password?</Link>
      <button className="btn-primary w-full">Log in</button></form>
    <p className="mt-5 text-center text-sm">New here? <Link to="/register" className="font-semibold text-primary">Create an account</Link></p></Shell>
}
const STEPS = ['Email', 'Your details', 'Password']
function Stepper({ step }) {
  const line = (on) => `h-0.5 flex-1 ${on ? 'bg-green-400' : 'bg-slate-200'}`
  return (
    <ol className="mb-6 flex" aria-label="Sign-up steps">
      {STEPS.map((l, i) => (
        <li key={l} className="flex flex-1 flex-col items-center text-xs" aria-current={step === i ? 'step' : undefined}>
          <div className="flex w-full items-center">
            <span className={i === 0 ? 'flex-1' : line(i <= step)} />
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i < step ? 'bg-green-500 text-white' : i === step ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'}`}>{i < step ? '✓' : i + 1}</span>
            <span className={i === STEPS.length - 1 ? 'flex-1' : line(i < step)} />
          </div>
          <span className={`mt-1 font-semibold ${i === step ? 'text-ink' : 'text-slate-400'}`}>{l}</span>
        </li>))}
    </ol>)
}
const Back = ({ onClick }) => <button type="button" className="btn-outline" onClick={onClick}>Back</button>
const SUBS = ['First, verify your email address.', 'Tell us a little about you.', 'Choose a password to finish.']

export function Register() {
  const { register, notify } = useStore(), nav = useNavigate()
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false)
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '', role: 'student' })
  const [otp, setOtp] = useState(''), [sent, setSent] = useState(false), [proof, setProof] = useState(''), [cool, setCool] = useCountdown()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const emailOk = /^\S+@\S+\.\S+$/.test(f.email)
  const changeEmail = (e) => { setF({ ...f, email: e.target.value }); setSent(false); setOtp(''); setProof('') } // a new email must be verified again

  const sendOtp = async () => {
    setBusy(true)
    try { await api('/auth/register-otp', { method: 'POST', body: { email: f.email } }); setSent(true); setCool(60); notify('OTP sent. Check your email (and the spam folder)') } catch (err) { notify(err.message) }
    setBusy(false)
  }
  const verify = async () => {
    setBusy(true)
    try { const d = await api('/auth/verify-email', { method: 'POST', body: { email: f.email, otp } }); setProof(d.emailToken); notify('Email verified'); setStep(1) } catch (err) { notify(err.message) }
    setBusy(false)
  }
  const create = async () => {
    if (f.password !== f.confirm) return notify('Passwords do not match')
    setBusy(true)
    try {
      const u = await register({ name: f.name, email: f.email, phone: f.phone, password: f.password, role: f.role, emailToken: proof })
      notify(u.role === 'owner' ? 'Account created. Verify your ID from the dashboard before listing a property' : 'Account created. Verify your ID from the dashboard before booking')
      nav(u.role === 'owner' ? '/dashboard' : '/')
    } catch (err) {
      if (/verify your email again/i.test(err.message)) { setProof(''); setSent(false); setOtp(''); setStep(0) } // the email proof expired: start again from step 1
      notify(err.message)
    }
    setBusy(false)
  }
  const go = (fn) => (e) => { e.preventDefault(); fn() }

  return <Shell title="Create your account" sub={SUBS[step]}>
    <Stepper step={step} />
    {step === 0 && <form onSubmit={go(proof ? () => setStep(1) : sent ? verify : sendOtp)}>
      <Field label="Email" type="email" required value={f.email} onChange={changeEmail} />
      {proof ? <><p className="mb-4 rounded-lg bg-green-50 p-3 text-sm font-medium text-green-800">✓ Email verified</p><button className="btn-primary w-full">Continue</button></>
        : !sent ? <button className="btn-primary w-full" disabled={busy || !emailOk}>{busy ? 'Sending…' : 'Send OTP'}</button>
        : <><OtpInput value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
            <button className="btn-primary w-full" disabled={busy || otp.length !== 6}>{busy ? 'Verifying…' : 'Verify OTP'}</button>
            <button type="button" className="mt-3 block w-full text-center text-sm font-semibold text-primary disabled:text-slate-400" disabled={cool > 0 || busy} onClick={sendOtp}>{cool > 0 ? `Resend OTP in ${cool}s` : 'Resend OTP'}</button></>}
    </form>}
    {step === 1 && <form onSubmit={go(() => setStep(2))}>
      <div className="mb-5 grid grid-cols-2 gap-2">{[['student', 'Student / Tenant'], ['owner', 'PG Owner']].map(([v, l]) => <label key={v} className={`cursor-pointer rounded-xl border p-3 text-center text-sm font-semibold ${f.role === v ? 'border-primary bg-blue-50 text-primary' : 'border-slate-200'}`}><input type="radio" className="sr-only" name="role" checked={f.role === v} onChange={() => setF({ ...f, role: v })} />{l}</label>)}</div>
      <Field label="Full name" required value={f.name} onChange={set('name')} />
      <Field label="Phone" type="tel" required pattern="[0-9]{10}" title="10-digit mobile number" value={f.phone} onChange={set('phone')} />
      <div className="flex gap-3"><Back onClick={() => setStep(0)} /><button className="btn-primary flex-1">Continue</button></div>
    </form>}
    {step === 2 && <form onSubmit={go(create)}>
      <p className="mb-4 text-sm">Signing up as <b className="text-ink">{f.email}</b></p>
      <Field label="Password" type="password" required minLength={6} value={f.password} onChange={set('password')} />
      <Field label="Confirm password" type="password" required value={f.confirm} onChange={set('confirm')} error={f.confirm && f.confirm !== f.password && 'Passwords do not match'} />
      <div className="flex gap-3"><Back onClick={() => setStep(1)} /><button className="btn-primary flex-1" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button></div>
    </form>}
    <p className="mt-5 text-center text-sm">Already registered? <Link to="/login" className="font-semibold text-primary">Log in</Link></p></Shell>
}
export function Forgot() {
  const { notify } = useStore(), nav = useNavigate()
  const [step, setStep] = useState(1), [email, setEmail] = useState(''), [otp, setOtp] = useState(''), [pw, setPw] = useState(''), [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false), [cool, setCool] = useCountdown()
  const send = async (e) => {
    e?.preventDefault(); setBusy(true)
    try { await api('/auth/forgot-password', { method: 'POST', body: { email } }); setStep(2); setCool(60); notify('If this email is registered, an OTP has been sent') } catch (err) { notify(err.message) }
    setBusy(false)
  }
  const reset = async (e) => {
    e.preventDefault()
    if (pw !== pw2) return notify('Passwords do not match')
    setBusy(true)
    try { await api('/auth/reset-password', { method: 'POST', body: { email, otp, password: pw } }); notify('Password updated. Please log in'); nav('/login') } catch (err) { notify(err.message) }
    setBusy(false)
  }
  return <Shell title="Reset password" sub={step === 1 ? 'Enter your email and we will send you an OTP.' : `Enter the OTP we emailed to ${email} and choose a new password.`}>
    {step === 1
      ? <form onSubmit={send}><Field label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /><button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send OTP'}</button></form>
      : <form onSubmit={reset}>
          <OtpInput value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          <Field label="New password" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} />
          <Field label="Confirm new password" type="password" required minLength={6} value={pw2} onChange={(e) => setPw2(e.target.value)} error={pw2 && pw !== pw2 && 'Passwords do not match'} />
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button>
          <button type="button" className="mt-3 block w-full text-center text-sm font-semibold text-primary disabled:text-slate-400" disabled={cool > 0 || busy} onClick={send}>{cool > 0 ? `Resend OTP in ${cool}s` : 'Resend OTP'}</button>
          <button type="button" className="mt-2 block w-full text-center text-sm text-slate-500" onClick={() => { setStep(1); setOtp('') }}>Use a different email</button>
        </form>}
    <Link to="/login" className="mt-5 block text-center text-sm font-semibold text-primary">Back to login</Link></Shell>
}
