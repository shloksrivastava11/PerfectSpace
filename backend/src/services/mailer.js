// import nodemailer from 'nodemailer'
// let transport
// const configured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
// export async function sendMail({ to, subject, text }) {
//   if (!configured()) {
//     if (process.env.NODE_ENV === 'production') throw new Error('Email is not configured (SMTP_* values missing)')
//     console.log(`\n[DEV MODE - SMTP not configured, email not sent]\nTo: ${to}\nSubject: ${subject}\n${text}\n`) // so you can test OTPs locally
//     return
//   }
//   const port = Number(process.env.SMTP_PORT || 587)
//   transport ||= nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } })
//   await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text })
// }



import { google } from 'googleapis'

const configured = () =>
  !!(
    process.env.GMAIL_CLIENT_ID &&
    process.env.GMAIL_CLIENT_SECRET &&
    process.env.GMAIL_REFRESH_TOKEN &&
    process.env.GMAIL_USER
  )

export async function sendMail({ to, subject, text }) {
  if (!configured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Gmail API is not configured')
    }

    console.log(
      `[DEV MODE - Email not sent]\nTo: ${to}\nSubject: ${subject}\n${text}`
    )
    return
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GMAIL_CLIENT_ID,
    process.env.GMAIL_CLIENT_SECRET
  )

  oauth2Client.setCredentials({
    refresh_token: process.env.GMAIL_REFRESH_TOKEN
  })

  const gmail = google.gmail({
    version: 'v1',
    auth: oauth2Client
  })

  const from = process.env.GMAIL_USER

  const message = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    '',
    text
  ].join('\r\n')

  const raw = Buffer.from(message).toString('base64url')

  await gmail.users.messages.send({
    userId: 'me',
    requestBody: { raw }
  })
}
