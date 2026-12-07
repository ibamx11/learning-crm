Database changes are applied as Supabase migrations on project `ustoz`.
`functions/teacher-access` is the deployed Edge Function that creates teacher logins (copy kept here for reference).
`functions/tg` is the Telegram bot for parents (deployed with verify_jwt off: Telegram calls it with a secret header, the app with a user JWT that the function checks itself). The bot token lives in `platform_secrets`, readable only by the service role.
