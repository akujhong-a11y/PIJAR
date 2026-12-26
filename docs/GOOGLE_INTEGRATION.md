# Google Integration Plan

No Google Cloud project, credentials or verified API quota yet. Implement login in Phase 02, Drive import in Phase 07. Confirm current official provider requirements, scope restrictions, billing/quota and consent-screen review in those phases before configuration.

## Login
Create project PIJAR, configure branding/privacy policy/test users, register web OAuth client with exact redirect URIs for dev/staging/prod. Android OAuth client and signing certificate configuration later. Use OIDC minimal scopes openid/email/profile; verify tokens server-side; never expose client secret. Maintain separate authorization consent and token storage for Drive. Use distinct environment configuration and revoke sessions on unlink/suspension.

## Drive public link import
Admin supplies supported HTTPS Google Drive file or folder link. Parse allowlisted host/path into resource ID and use Drive API documented resource access, not request arbitrary remote URLs. Handle resource keys, pagination, supported image MIME, nested folders bounded by limits, quota/429, inaccessible/restricted files and revoked permissions. Public sharing does not guarantee API listing/download; show actionable error and offer authorized OAuth import, not access bypass. Verify uploader rights and consent before ingestion.

## Authorized import
Request least-privilege Drive scope sufficient for user-selected files via approved flow/Picker where feasible; verify actual folder enumeration access and scope requirements. Separate consent from login, encrypted tokens, revoke on disconnect, no unnecessary persistent refresh token. Job states preserve partial success and retry safely. Validate bytes after download, deduplicate only within scope. Rate limit, bounded timeouts and exponential backoff. Never import a public folder merely because link exists without admin confirmation of authorization. Keep secrets in environment/secret manager, never Git/logs/browser bundle.
