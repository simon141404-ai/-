# Newsletter, reader login and comments — setup checklist

This PR ships the code. Three things can only be done from your own dashboards;
each one takes a few minutes.

## 1. Newsletter email (choose one provider)

The API sends mail with whichever provider it finds first:

| Provider | Variables to add in Vercel → Settings → Environment Variables |
| --- | --- |
| Resend | `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL` (e.g. `পরিসর <hello@yourdomain.com>`) |
| Brevo | `BREVO_API_KEY`, `NEWSLETTER_FROM_EMAIL` |
| SMTP | `SMTP_HOST`, `SMTP_PORT` (587 or 465), `SMTP_USER`, `SMTP_PASS`, `NEWSLETTER_FROM_EMAIL` |

Optional:

- `NEWSLETTER_SECRET` — key used to sign unsubscribe links. Without it the
  service role key is used, which also works; set it if you ever rotate keys.
- `NEWSLETTER_ADMIN_TOKEN` — lets a cron job or script call
  `POST /api/newsletter/digest` with the header `x-admin-token`.

After adding the variables, redeploy and open `/api/newsletter/status`. You
should see `"emailConfigured": true`. Without credentials the subscribe card
still stores the address, and the server log names the missing variables.

Send a test: open the site, subscribe with your own address, then check
`/api/newsletter/status` and your inbox. To mail an article to everyone:

```bash
curl -X POST https://porishor.vercel.app/api/newsletter/digest \
  -H "x-admin-token: $NEWSLETTER_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"latest": 1, "dryRun": true}'   # drop dryRun to really send
```

## 2. Six-digit login code (Supabase)

Supabase → Authentication → Email Templates → **Magic Link**. Keep
`{{ .ConfirmationURL }}` for the link and add the code line:

```html
<p>আপনার কোড: <strong>{{ .Token }}</strong></p>
```

Also set Authentication → URL Configuration → Site URL to
`https://porishor.vercel.app` and add it under Redirect URLs.

## 3. Google login (Supabase)

Authentication → Providers → Google: enable it and paste the Google OAuth
client ID/secret. Until then the button explains the situation in Bengali and
moves focus to the email field instead of doing nothing.

## 4. Comments table (Supabase SQL Editor)

Run `supabase/migrations/20261224000000_reader_comments_and_profile_prefs.sql`.
Until then article pages show "মন্তব্য সিস্টেম এখনো চালু হয়নি" and everything
else keeps working.
