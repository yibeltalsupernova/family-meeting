# Family meeting app (prototype)

1. Supabase: you already ran the schema. Now run `supabase/seed.sql` in the SQL Editor.
2. Supabase > Authentication > Users > Add user: create an email and password (tick auto confirm).
   Then turn off "Allow new users to sign up" in the Authentication sign-in settings.
3. Push these files to GitHub (files must be at the repo root).
4. Vercel > Add New > Project > import `family-meeting`. Add the two variables from `.env.example`
   (values from Supabase project settings, API section), then Deploy.
5. Open the site with internet, sign in, open the meeting screen and reload once. Then test offline.

Prototype limits: use fake data only. Any signed-in user can read and change everything,
and short PIN hashes are stored on the phone, so they can be cracked.

