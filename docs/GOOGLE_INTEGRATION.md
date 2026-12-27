# Google Integration Plan

Phase 02 implements Google web login. Phase 07 imports eligible Drive photos into the existing private photo pipeline. This feature has its own Google authorization and acceptance evidence. [Phase 07 dependencies](ROADMAP.md#phase-07-yang-direkomendasikan)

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

## Phase 07 Google Cloud setup

1. Enable **Google Drive API** in a Google Cloud project. Enable **Google Picker API** for file selection. Under Google Auth Platform configure the branding, audience and authorized test accounts. Create a new OAuth client of type **Web application** for Drive.
2. Register `http://localhost:3100/api/drive/oauth/callback` as the Drive client's authorized redirect URI and `http://localhost:3100` as the authorized JavaScript origin for the browser flow. Use the same host as `WEB_BASE_URL`. Keep the existing Phase 02 callback and OAuth client configuration.
3. Create a server API key restricted to Google Drive API for public links. Create a separate browser API key restricted to Google Picker API. For website restrictions, allow `http://localhost:3100/*` and `https://docs.google.com/*` because Picker runs in a Google-hosted iframe. Use the numeric Cloud project number from the same project as the Drive OAuth client. [Picker setup](https://developers.google.com/workspace/drive/picker/guides/web-picker) [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
4. Fill the ignored local `.env` with the settings below. Keep client secrets, the server key and encryption key in the local configuration. Restart the affected local services with `docker compose up -d --no-build --no-deps --force-recreate --wait api worker`.

| Environment variable | Value |
|---|---|
| `GOOGLE_DRIVE_CLIENT_ID` and `GOOGLE_DRIVE_CLIENT_SECRET` | Dedicated Drive OAuth web client. |
| `GOOGLE_DRIVE_REDIRECT_URI` | Leave blank for the callback derived from `WEB_BASE_URL`, or use the exact callback above. |
| `GOOGLE_DRIVE_ENCRYPTION_KEY` | A dedicated Fernet key. The local initializer generates the key if missing. Retain it when rebuilding the containers. Reconnect grants and regenerate previews after replacing the key. |
| `GOOGLE_DRIVE_API_KEY` | Server Drive API key for public links. |
| `GOOGLE_DRIVE_PICKER_API_KEY` and `GOOGLE_DRIVE_PROJECT_NUMBER` | Browser Picker key and numeric project number. |

Run the initializer to complete the local `.env` without displaying generated secrets or replacing an existing Drive key. Fill Google-issued values in a local editor.

```powershell
python scripts/init_dev_env.py
```

The OAuth request uses only `https://www.googleapis.com/auth/drive.file`. The application reads files through the Drive API. A private link by itself does not grant the app access. Select the eligible files through Picker. The API may list only children already granted to the app when a folder is selected. For public links, honor the Google resource key and download permissions. The application does not request broader Drive access on failure. [Scope and Picker behavior](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) [Resource-key handling](https://developers.google.com/workspace/drive/api/guides/resource-keys) [Public folder listing](https://developers.google.com/workspace/drive/api/guides/search-files)

## Phase 07 behavior and limits

In the Admin event detail, open the destination album, expand **Unggah dan kelola foto**, and select **Import melalui link Google Drive** under **Jenis unggahan**. The album displays the Drive link field, connection and selected-file progress for that destination. The link field accepts input while credentials are missing. Preview and connection actions become available according to the configured source. A request in progress shows an explicit status and failed requests allow another attempt. The separate `/admin/import/drive` workspace can also be used to select an event and album. After OAuth, it retains the destination and offers a link back to the album.

Preview shows eligible photos, names and sizes, with an enlarged view when the thumbnail is available. Select or clear all items across pages and review the selected count and total size before confirming the import. Loading placeholders and an explicit fallback keep file selection available when individual thumbnails cannot load. The import uses JPEG/PNG only, at most 10 MiB per file, 100 photos per preview and 200 MiB per selected batch. Picker accepts up to 20 roots. Folder traversal is bounded to three nested levels, 12 folders and 24 listing requests. A truncated preview lets the organizer choose a smaller source. New photos stay private until the organizer shares them through the existing album controls.

**Batalkan semua** clears selected photos and resets the consent checkbox. **Batalkan tinjauan** closes the review and returns focus to the link field. Canceling Picker retains any existing review. Jobs already submitted remain in import history and continue through the worker. The current Drive grant determines the connection status. [Picker cancellation callback](https://developers.google.com/workspace/drive/picker/reference/picker.action.cancel)

Preview images use a same-origin route tied to the active PIJAR session, current album management access, the draft owner and the draft expiry. The server reuses the draft's public or authorized access and the download validation pipeline to generate a JPEG up to 640 × 640 pixels in memory. The browser receives the JPEG with private response headers. Preview does not save a photo to MinIO or create an import batch. [Drive media downloads](https://developers.google.com/workspace/drive/api/guides/manage-downloads)

The worker checks current tenant permissions, Google metadata, availability, file signature and snapshot size before ingestion. The Phase 04 pipeline verifies decoding, creates thumbnails and deduplicates within the event. Quota responses use bounded backoff. Imports record per-file outcomes and allow retry of recoverable failures within six hours and three attempts. Reconnect or start a fresh preview if the source or its authorization changed. Disconnection immediately removes the local grant and attempts to revoke it at Google. A provider revocation failure is shown in the UI so the user can remove the app grant in Google account settings.

See [Phase 07 verification](TESTING.md#phase-07-drive-import-verification) for the fixture/manual evidence boundary.

In the Phase 08D workspace, missing capabilities are described in terms of their available import modes. Keep environment variable names, callback instructions, OAuth setup and Compose commands in this developer guide. [Workspace verification](TESTING.md#phase-08d-workspace-regression)
