# Tuition Wallah

Home tuition across Pan India and one-to-one online classes worldwide. Parents post a requirement,
tutors register and join, and coordinators match them. Includes the public site plus admin, tutor
and student panels (attendance, homework, tests, monthly reports).

## Run locally
```
npm install
cp .env.example .env     # fill in the values
npm run dev
```

## Deploy (Vercel + Supabase)
1. Create a Supabase project and run, in order: `supabase_schema.sql`, `supabase_hardening.sql`,
   `supabase_portal_migration.sql`, `supabase_password_reset_code.sql`, then `supabase_demo_accounts.sql`
   (demo logins, delete before launch).
2. In Vercel add the variables from `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SESSION_SECRET`, `ADMIN_EMAILS`, `ADMIN_PASSWORD`).

## Demo logins (after running the demo SQL)
- Tutor `/tutor`: ID `TW-DEMO1`, password `Demo@1234`
- Student `/student`: ID `HWDEMO1`, password `Demo@1234`

Contact: +91 62030 74834, Instagram @tuition__wallah_
