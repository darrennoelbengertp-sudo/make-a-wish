# Make a Wish — Frontend Stage 1

This folder contains the first frontend shell for the Make a Wish shared workspace.

## Included
- Email/password sign-in using Supabase Auth
- Persistent Supabase session
- Sign-out
- Basic responsive dashboard shell
- Shared workspace lookup

## Configuration
The Supabase project URL and publishable key are configured in `app.js`.
A Supabase publishable key is intended for browser use. Never put a `service_role` or secret key in frontend files.

## Run locally
Because `app.js` uses JavaScript modules, serve this folder with a local static web server rather than opening `index.html` as a `file://` URL.

## Deploy
Upload `index.html`, `styles.css`, and `app.js` to the root of the GitHub repository. Enable GitHub Pages from the repository's Pages settings if your GitHub plan and repository visibility support it.

## Important
This is an initial login and layout shell, not the completed accounting application. Do not use it to record real financial transactions yet. The accounting engine still needs further testing and additional safeguards.
