# Threat Model

Assets: user accounts, OAuth tokens, invitation/session secrets, private photos and thumbnails, biometric vectors, metadata, job queues, backup and audit records. Trust boundaries: browser/mobile → HTTPS/API → DB/storage/queue → worker → Google. Actors: unauthenticated attacker, malicious client/admin, compromised service or insider. STRIDE-inspired review; severity here is planning priority, not measured risk.

| Threat | Priority | Planned control / test |
|---|---|---|
| Cross-tenant IDOR, resource enumeration | Critical | Composite scope, deny by default, two-tenant tests on every route |
| Role escalation or session hijack | Critical | Verified OIDC, server-side RBAC, secure cookies/tokens, expiry/revoke |
| Face search abuse or false match | Critical | Auth, consent, self-query, scoped collection, calibrated threshold, independent photo ACL, rate limit |
| Raw biometric exfiltration | Critical | No public vector API, restricted service ACL, encryption, audit redaction |
| Public object leakage | Critical | Private buckets, authorization before signed URL, short expiration |
| ZIP traversal / decompression bomb | High | Reject absolute/parent paths, symlinks, unsafe entries; cap size/count/ratio/time |
| SSRF through Drive import | High | Parse allowlisted hosts/IDs, no arbitrary URL fetch, restrict redirects and egress |
| Image parser abuse | High | Signature validation, pixel/byte limits, sandbox/restricted worker, library review |
| CSRF / XSS / injection | High | CSRF token/origin, escaping/CSP, parameterized queries, validation |
| Queue replay and denial of service | High | Idempotency, bounded concurrency/quota, retry limits, separate search capacity |
| Secret leakage | High | Secret store, ignored files, scoped keys, scanning and rotation |
| Unlawful retention or resurrected data | High | Deletion workflows, TTL, backup reconciliation, consent audit |
| Audit tampering / insider misuse | High | Restricted append policy, sensitive action audit and review |
| Dependency/model tampering | High | Lockfiles, hash/license manifest, trusted sources, vulnerability checks |

Phase 11 review adds actual data flows, control owners, test evidence, remaining risk, remediation deadlines and explicit sign-off. No security test has been run against an application in Phase 00.
