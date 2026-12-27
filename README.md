# Smart Attendance

A mobile-first attendance and guardian-notification app for a Bangladesh school or madrasa. It uses Express, SQLite, bcrypt password hashing, and server-side sessions. The database is created automatically at `data/smart-attendance.sqlite` on first run, and demo records are seeded automatically.

## Run locally

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set a strong `SESSION_SECRET` (optional for local demo).
4. Run `npm start` and visit [http://localhost:3000](http://localhost:3000).

## Demo accounts

| Role | Username | Password |
| --- | --- | --- |
| Admin | `admin` | `Admin123!` |
| Teacher 1 | `teacher1` | `Teacher123!` |
| Teacher 2 | `teacher2` | `Teacher123!` |
| Guardian 1 | `guardian1` | `Guardian123!` |

Guardian demo accounts are `guardian1` through `guardian30`; all use `Guardian123!`. The seed includes three classes (6-A, 7-A, 8-A), two teachers, 30 students, and 30 guardian accounts. Teacher 1 is assigned to 6-A; Teacher 2 is assigned to 7-A and 8-A. Admin can create the other grade 6–10 sections A/B, teachers, and students.

## SMS and WhatsApp delivery

Attendance submission records attendance first, then sends a Bangla message for each student over both SMS and WhatsApp using the Twilio Messages API. Configure the corresponding Twilio values in `.env` and restart the app:

- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_FROM_NUMBER` (SMS-enabled sender)
- `TWILIO_WHATSAPP_FROM` (approved WhatsApp sender, commonly `whatsapp:+14155238886` for the Twilio sandbox)

If a channel is not configured or the provider rejects a message, its delivery is recorded as **Failed** with the reason in the admin Message Log. Successful API acceptance is logged as **Sent**. Confirm WhatsApp opt-in/template requirements and local messaging regulations with your provider before production use.

## Features

- Admin, teacher, and guardian login with role-based access; teachers can only take attendance for assigned classes.
- Dashboard totals, class/student directory, search, class and teacher management, attendance history, and monthly attendance-rate reports.
- Mark all Present, change individual statuses, and submit a class attendance sheet. Duplicate class/day submissions are blocked for teachers; admins can edit an existing sheet.
- Bangla guardian notifications and a delivery log for SMS and WhatsApp.
- SQLite-backed records persist across restarts. Back up the `data/` directory regularly.

For production, use HTTPS, a unique long random `SESSION_SECRET`, secure deployment secrets, regular database backups, and a supported Twilio sender.
