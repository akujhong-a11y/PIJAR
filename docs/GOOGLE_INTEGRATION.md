# Google Integration Plan

Phase 02 implements Google web login. Live testing requires a configured Google OAuth web client. Drive import remains for Phase 07.

## Login
1. In Google Cloud Console / Google Auth Platform, choose the project, configure Branding and Audience, and add authorized test users when using a testing audience.
2. Create an OAuth client of type **Web application**. Register exactly `http://localhost:3100/api/auth/google/callback` as an authorized redirect URI for the default setup. Change the callback and `WEB_BASE_URL` together when using a different origin. Use the same host spelling in the browser. Google Sign-In uses the server-side authorization code flow, S256 PKCE, and `openid email profile`.
3. Store `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in ignored `.env`. Leave `GOOGLE_REDIRECT_URI` empty to derive it from `WEB_BASE_URL`, or set the exact same callback. Set `AUTH_SESSION_SECONDS` and `AUTH_RATE_LIMIT` only to override their local defaults of 28,800 seconds and 30 requests/minute per direct API peer per auth action.
4. Run `docker compose up -d --wait api web`. Open `/login` and verify provider consent, returning-account sign-in, `/profile`, and logout using an authorized test account. For `redirect_uri_mismatch`, compare the registered URI, web origin and environment, then confirm the `api` container was recreated. If Google cancels or rejects the flow, begin again from `/login`.

Use `http://localhost:3100/login` with the default Compose stack. Port 3100 serves plain HTTP, so an HTTPS request fails before Next.js receives it. When TLS is terminated by a configured proxy, set `WEB_BASE_URL` to the actual HTTPS origin and register that origin's exact callback in Google. The API chooses the `Secure` and `__Host-` cookie attributes from `WEB_BASE_URL`. The login form uses the configured origin, and a direct sign-in request to an alternate host returns to that origin before creating a flow cookie.

The Google account chooser is shown on each sign-in. Start a new attempt from `/login` in one tab if the app reports that the sign-in flow ended. A stale callback, a mismatched state, and a provider response rejected during exchange require a fresh Google attempt. The audit log records fixed failure reasons such as `missing_flow_cookie`, `state_mismatch`, `flow_expired_or_consumed`, or `provider_exchange_rejected`. Failed attempts before identity verification have no attached account ID.

The API exchanges codes and checks the ID token against Google's signing keys using PyJWT `2.15.1` with `cryptography` `51.0.1`. Fixture tests exercise the protocol without contacting Google's live service. Keep web client secrets out of the browser, Git and logs. [Google OIDC](https://developers.google.com/identity/openid-connect/openid-connect), [Google OIDC endpoint reference](https://developers.google.com/identity/openid-connect/reference), [PyJWT validation](https://pyjwt.readthedocs.io/en/stable/api.html).

## Drive public link import
Admin supplies supported HTTPS Google Drive file or folder link. Parse allowlisted host/path into resource ID and use Drive API documented resource access, not request arbitrary remote URLs. Handle resource keys, pagination, supported image MIME, nested folders bounded by limits, quota/429, inaccessible/restricted files and revoked permissions. Public sharing does not guarantee API listing/download; show actionable error and offer authorized OAuth import, not access bypass. Verify uploader rights and consent before ingestion.

## Authorized import
Request least-privilege Drive scope sufficient for user-selected files via approved flow/Picker where feasible; verify actual folder enumeration access and scope requirements. Separate consent from login, encrypted tokens, revoke on disconnect, no unnecessary persistent refresh token. Job states preserve partial success and retry safely. Validate bytes after download, deduplicate only within scope. Rate limit, bounded timeouts and exponential backoff. Never import a public folder merely because link exists without admin confirmation of authorization. Keep secrets in environment/secret manager, never Git/logs/browser bundle.
