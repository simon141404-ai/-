# Google Sign-In configuration for পরিসর

The website includes the Google sign-in button and Supabase Auth redirect callback. Google OAuth credentials must be configured once before authentication can complete.

1. In Google Cloud Console, create an OAuth Client ID of type **Web application**.
2. Add this authorized JavaScript origin: `https://porishor.vercel.app`.
3. Add this authorized redirect URI: `https://fimhtrygwxnattglwxih.supabase.co/auth/v1/callback`.
4. In Supabase → Authentication → Sign In / Providers → Google, enable Google and enter the Web Client ID and Client Secret.
5. In Supabase → Authentication → URL Configuration, set Site URL to `https://porishor.vercel.app` and add `https://porishor.vercel.app/**` to Redirect URLs.
6. Save. Never put the Google Client Secret in Vercel environment variables or frontend source code.

Google reader accounts are separate from privileged Admin profiles; Google sign-in never grants Admin access.

## Audio reader

The Listen page and article player use the browser Web Speech API with a Bengali locale preference. Voice availability and background playback depend on browser/device support. This release reads article text aloud; it does not create or host MP3 recordings.