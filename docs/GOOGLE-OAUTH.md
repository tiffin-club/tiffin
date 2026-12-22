# Tiffin Google OAuth / SSO (Campsite-parallel)

## Goal

Same pattern as Campsite (`<CAMPSITE_GCP_PROJECT_ID>` / Campsite Web + optional Agent client), for **Tiffin** public hosts only.

| Campsite | Tiffin |
|---|---|
| Project **Campsite** `<CAMPSITE_GCP_PROJECT_ID>` | Project **Tiffin** `<GCP_PROJECT_ID>` (number `<GCP_PROJECT_NUMBER>`) |
| `https://campsite.ing` | `https://tiffin.club` |
| `https://app` N/A (same site) | `https://app.tiffin.club` |
| `https://staging.campsite.ing` | `https://staging.tiffin.club` |
| Callback `/auth/google/callback` | same path on app + staging |
| Branding `/about` `/privacy` `/terms` | live on tiffin.club |
| Support email support@ / owner | `owner@example.com` (until support@tiffin.club is GCP-ready) |

**Do not** put Tiffin OAuth clients only on Campsite project long-term — product identity is independent. New project already created.

## Created (CLI)

- [x] GCP project **Tiffin** id `<GCP_PROJECT_ID>`, number `<GCP_PROJECT_NUMBER>`
- [x] Billing linked (`<BILLING_ACCOUNT_ID>`)
- [x] APIs enabled: IAM, People, CRM, IAP (IAP OAuth Admin API **cannot** create brands on non-org projects — use Console Auth Platform UI)
- [x] Public branding URLs live:
  - https://tiffin.club/about
  - https://tiffin.club/privacy
  - https://tiffin.club/terms
- [x] OAuth route stubs on app/staging:
  - `GET /auth/google/start` → 501 JSON stub
  - `GET /auth/google/callback` → 501 JSON stub (redirect URI reserved)

## Owner / agent next (Console — needs interactive GCP login)

Open: https://console.cloud.google.com/auth/overview?project=<GCP_PROJECT_ID>

1. **OAuth consent / Branding**
   - App name: `Tiffin`
   - User type: External
   - Homepage: `https://tiffin.club/about`
   - Privacy: `https://tiffin.club/privacy`
   - Terms: `https://tiffin.club/terms`
   - Authorized domains: `tiffin.club`
   - Support email: `owner@example.com` (or `support@tiffin.club` when verified)
   - Audience: Testing first, then Production when ready (mirror Campsite gate discipline)

2. **Clients (Web application)** — create two like Campsite:
   - **Tiffin Web**
     - JS origins: `https://app.tiffin.club`, `https://staging.tiffin.club` (and apex if needed)
     - Redirect URIs:
       - `https://app.tiffin.club/auth/google/callback`
       - `https://staging.tiffin.club/auth/google/callback`
       - `https://hermes.tiffin.club/auth/google/callback` (Hermes signs in at its own address; `redirect_uri_mismatch` until it is added)
   - **Tiffin Agent (Workspace MCP)** optional later — AI-agent option ON, same redirects when MCP lands

3. **Scopes (phase 1 SSO only)**  
   - `openid`, `email`, `profile`  
   - Do **not** add Gmail/Calendar/Tasks readonly until verification plan exists (Campsite lesson).

4. **Secrets**
   - Client secret → GitHub env `staging` / `production` as `GOOGLE_CLIENT_SECRET` (and ID as var/secret)
   - Never commit secrets; never paste into chat/Drive
   - Wrangler: `wrangler secret put GOOGLE_CLIENT_SECRET` on `tiffin-app` / `tiffin-staging` when app wired

5. **Search Console**  
   - Domain `tiffin.club` already has a site verification TXT; keep for branding ownership.

## Blocked this session

- Interactive Google Cloud Console login (passkey / password challenge for the owner account and support@tiffin.club) — agent could not complete step-up auth.
- OAuth client ID/secret creation therefore pending Console UI after you unlock GCP once.

## Verify after client exists

```bash
curl -sS 'https://app.tiffin.club/auth/google/start'   # becomes 302 when wired
curl -sSI 'https://tiffin.club/privacy' | head
```

## Workspace connection (Calendar, Drive, Gmail for the agent)

The Apps sheet's Google row (`app-shell/src/connector/workspace.ts`). It is off until the vault and a Google client are set.
Google's MCP servers refuse a client that is not marked as an AI agent's, so this needs its own client:

1. **Enable the MCP services** in project `<GCP_PROJECT_ID>`: Calendar, Drive and Gmail MCP (APIs & Services → Library; each is "… MCP API").
2. **Client: Tiffin Agent (Web application)** with "AI agent" on, redirect URIs
   `https://app.tiffin.club/auth/google/workspace/callback` and `https://staging.tiffin.club/auth/google/workspace/callback`.
   Secrets `GOOGLE_AGENT_CLIENT_ID` / `GOOGLE_AGENT_CLIENT_SECRET` beside the sign-in ones. Without it the sign-in client
   is used and Google's MCP will answer "refused" (the app tells you so).
3. **Scopes** on the consent screen: `calendar.events.readonly`, `drive.readonly`, `gmail.readonly`. Drive's read scope and
   Gmail's are *restricted*: until Google's yearly security assessment, only **test users** of the project can allow them.
   Add the owner's account under Audience → Test users.
4. `VAULT_SECRET` must be set (the same one the ChatGPT plan uses).

## Workspace callbacks (Calendar, Gmail, Drive): one per host that connects Google

The connection returns to the host it started from (`src/connector/workspace.ts`, `redirectUri` = that host's `APP_ORIGIN`), because the sign-in cookie lives there. Google refuses a host whose callback is not on the OAuth client (`Error 400: redirect_uri_mismatch`). Add every one, to the AI-agent client and the login client alike:

- `https://app.tiffin.club/auth/google/workspace/callback`
- `https://staging.tiffin.club/auth/google/workspace/callback`
- `https://hermes.tiffin.club/auth/google/workspace/callback` (missing on 2026-12-10: Connect Google on Hermes fails at Google)

Web-client redirect URIs are edited only in the Console (Auth Platform, Clients); no CLI or API does it.
