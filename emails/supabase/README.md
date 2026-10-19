# Supabase auth email templates

Paste each file into **Supabase → Authentication → Email Templates**, with the matching subject.
Regenerate with `node scripts/build-email-templates.mjs`.

| Template file | Subject |
| --- | --- |
| confirm-signup.html | Confirm your Backlink Generator account |
| magic-link.html | Your Backlink Generator sign-in code |
| invite.html | You've been invited to Backlink Generator |
| recovery.html | Reset your Backlink Generator password |
| email-change.html | Confirm your new Backlink Generator email |
| reauthentication.html | Your Backlink Generator verification code |

Mapping to Supabase tabs: confirm-signup = "Confirm sign up", magic-link = "Magic link",
invite = "Invite user", recovery = "Reset password", email-change = "Change email address",
reauthentication = "Reauthentication".

The OTP login uses **Magic link** for existing users and **Confirm sign up** for new users, so
both templates show the 6-digit `{{ .Token }}` code as well as a link.
