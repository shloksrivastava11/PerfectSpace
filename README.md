# PerfectSpace

    PerfectSpace/
      backend/    Express + MongoDB API   (http://localhost:5000)
      frontend/   React + Vite website    (http://localhost:5173)

## 1. Backend (pehle ye chalao)
    cd backend
    copy .env.example .env      (Mac/Linux: cp .env.example .env)
    # .env mein JWT_SECRET aur MONGO_URI set karo
    npm install
    npm run seed
    npm run dev

## 2. Frontend (naye terminal mein)
    cd frontend
    npm install
    npm run dev

## Admin login (seed ke baad)
admin@perfectspace.in / Admin@12345
Owner: owner@perfectspace.in / Owner@123
Student: student@perfectspace.in / Student@123

## Online payment
Without keys, "Book online" runs in DEMO mode (no money moves). For real payments add RAZORPAY_KEY_ID and
RAZORPAY_KEY_SECRET (test keys from dashboard.razorpay.com) to backend/.env and restart the backend.

## Visit / booking contact
Owner phone and exact address are shown to a student only after the owner approves that student's visit or booking.

## ID verification (students and owners)
- After signing up (it is NOT part of registration), a student or owner uploads an ID (College ID, Aadhaar, Driving Licence, Voter ID or Passport; JPG/PNG/WebP/PDF, max 5 MB) from Dashboard > ID verification.
- Admin opens Dashboard > ID verification, views the document and clicks Verify or Reject (a reason is required; the student sees it).
- Until verified, a student can browse but cannot send booking requests, schedule visits or pay, and an owner cannot list a new property.
- Documents are stored privately in MongoDB and only the student and admins can open them. Roles that need verification are set in `VERIFY_ROLES` in `backend/src/models/User.js`.
- The seeded demo student and owner are already verified. Existing students/owners in your database start as "not submitted".

## Location search
Type any words in any order, e.g. `sector 62 noida` or `noida sector 62`. Every word must match the property name, area, city or state. The search boxes (home and Find PGs) suggest known locations while you type; use the arrow keys and Enter, or click.

## Refunds
- When an owner rejects (or a student cancels) a paid booking, the refund starts automatically.
- Razorpay keys set: the money goes back to the original payment method straight away. If Razorpay refuses, or in DEMO mode, the refund waits in Admin > Refunds.
- Admin > Refunds shows the student's saved UPI ID or bank account. Send the money, then click "Mark refunded" and enter the transaction reference. The student sees the status on their booking.
- Students add UPI or bank details in Dashboard > Profile > Refund details. Bank account numbers are stored encrypted (set `PAYOUT_SECRET` in `.env`).
- Deleting a property or user never drops paid bookings: they are cancelled, refunded and kept as records.

## Payments architecture (Route upgrade, Phase 2)
- All money is stored as integer paise (`amountPaise`, `commissionPaise`, `ownerSharePaise`). Calculations live in `backend/src/services/money.js`.
- Commission % and the refund policy are stored in one `Settings` document. Admin: `GET/PUT /api/admin/settings` (commission in basis points, 1000 = 10%).
- Commission and policy are frozen on each booking when the customer pays.
- `LedgerEntry` is an append-only audit trail (cannot be edited or deleted).
- Existing database: run `npm run migrate` once in `backend/` (add `-- --dry-run` to preview). Run tests with `npm test`.

## Email OTP (sign-up and forgot password)
- Sign-up has 3 steps: 1) email + OTP (checked immediately), 2) name, phone and role, 3) password. The OTP step gives a 30-minute "email verified" proof that the final sign-up call needs.
- Login > "Forgot password?": email -> OTP -> new password. Old logins of that account stop working after a reset.
- OTPs last 10 minutes, work once, lock after 5 wrong tries, and can be re-sent after 60 seconds (max 5 per hour). Only a hash is stored.
- Needs SMTP in `backend/.env` (see `.env.example`; for Gmail use an App Password). Run `npm install` in `backend/` (adds `nodemailer`).
- Without SMTP (and not in production) the OTP is printed in the server terminal, so you can test locally.

## Live chat (students and owners)
- Student: property page > "Chat with owner", or Dashboard > Messages. Owner: Dashboard > Messages (a chat shows up once a student writes).
- Messages are saved in the database; new ones appear instantly (Socket.IO) with an unread badge. Only the two people in a chat can read it. Admins cannot.
- Limits: 1000 characters per message, 30 messages per minute, 20 new chats per hour per user.
- Run `npm install` in both `backend/` and `frontend/` (new packages: `socket.io`, `socket.io-client`). If you deploy the frontend on a different address than the backend, set `VITE_API_URL` and `CLIENT_URL`.

## Room partner finder
- Page `/partners` (navbar: Room Partner), students only. Post what you need (budget, area, move-in date, room type, food, smoking, sleep schedule, about) and browse/filter other posts.
- Posting and messaging need an admin-verified ID. Posts show first name + a Verified badge. Phone numbers, emails and links are blocked in posts; people talk in the Messages chat (no extra setup).
- One active post per student, 5 posts a day at most. A post disappears after 45 days. Admin: Dashboard > Partner posts can remove any post.
