# Fix "cannot create account" when registering

## What is happening

The sign-in records of your Supabase project show every registration attempt since 07:13 UTC today being refused with "email rate limit exceeded". Nothing in the app broke.

Email confirmation is still switched on in your Supabase project (checked just now). So each new registration makes Supabase send a confirmation email, and Supabase's built-in email sender only allows a few emails per hour. After several registrations in a short time, it refuses new accounts until the hour passes. Signing in with an existing account is not affected, which is why sign-in still works.

## Steps

1. You switch off email confirmation in Supabase (I cannot change this setting from here):
   Supabase -> Authentication -> Sign In / Providers -> Email -> turn off "Confirm email" -> Save.
   With it off, no email is sent at registration, so the limit no longer applies and new students go straight to Home. This is also the change you asked for earlier.
2. I change the registration page in the phone app so that, if this limit is ever hit again, it says "Too many sign-ups right now. Please try again in an hour." instead of the general "cannot create account" message.
3. I make the same message change on the Admin Dashboard's create-account form.
4. I check both forms in the preview with a simulated refusal, and you try a real registration on the phone after step 1.

## Note

- If you prefer to keep email confirmation, the alternative is connecting your own email sending service in Supabase (Authentication -> Emails -> SMTP settings), which raises the limit. Tell me and I will adjust the plan.
- The message changes reach the phone only after the app is installed again; step 1 works immediately with the app you already have.

## Technical details

- Auth log: `POST /signup` -> 429 `over_email_send_rate_limit`; `auth/v1/settings` reports `mailer_autoconfirm: false`.
- Files: `expo/app/register.tsx` (map `error.status === 429` or `/rate limit/i` to the new message), `src/routes/auth.tsx` (same mapping in the sign-up branch).
- No database changes.
