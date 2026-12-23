import nodemailer from 'nodemailer'
let transport
const configured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
export async function sendMail({ to, subject, text }) {
  if (!configured()) {
    if (process.env.NODE_ENV === 'production') throw new Error('Email is not configured (SMTP_* values missing)')
    console.log(`\n[DEV MODE - SMTP not configured, email not sent]\nTo: ${to}\nSubject: ${subject}\n${text}\n`) // so you can test OTPs locally
    return
  }
  const port = Number(process.env.SMTP_PORT || 587)
  transport ||= nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } })
  await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text })
}
