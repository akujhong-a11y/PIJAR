# Product Requirements

## Problem and users
Large event galleries force manual scrolling. PIJAR reduces discovery time for authorized participants, while giving photographers an organized way to distribute photos. Target: wedding/event organizers, universities, photographers, companies, communities and clients.

## Goals
- Discover permitted photos by submitting one's own selfie, with quality feedback and ranked candidates.
- Offer practical bulk import via images/ZIP and Google Drive public folder link with OAuth fallback.
- Give distinct admin and superadmin portals, server-enforced access, Google login.
- Provide responsive, lightweight web and later Android sharing the API.
- Protect personal data, consent, private storage, file-derived index and deletion.

## Functional requirements
| ID | Requirement | Phase |
|---|---|---|
| FR-01 | Google login/logout, profile, roles and organization isolation | 02 |
| FR-02 | Event and album CRUD, invitation link/QR, scoped access | 03 |
| FR-03 | Multiple upload/ZIP, progress, thumbnail, dedupe and retry | 04 |
| FR-04 | Authorized face detection, index/version and quality reporting | 05 |
| FR-05 | Consent, temporary self-query, eligible candidate search and outcome contract for navigation | 06 |
| FR-06 | Drive public import and separately authorized OAuth fallback | 07 |
| FR-07 | Search-result navigation, gallery, photo detail, favorites and permissioned downloads | 08 |
| FR-08 | Admin analytics, job monitor, member/storage management | 09 |
| FR-09 | Superadmin account/org, suspension, audit, health and quotas | 10 |
| FR-10 | Cross-service retention, deletion and abuse/security hardening and verification | 11 |
| FR-11 | Benchmark, optimization, staging and production release | 12–13 |
| FR-12 | Flutter Android client and release testing | 14–16 |

## User journeys
Admin: login → organization → event/album → attest collection permissions → upload/import → background progress → review ready/failed → distribute scoped invitation. Client: invitation → login/authorization → consent → own selfie → quality rejection or candidate result → detail/gallery → permitted preview/download/favorite → privacy controls. Superadmin: sign in → authorized system health/account operations → audit; no routine face browsing.

## Non-functional requirements
Server-side RBAC, tenant isolation, accessibility target WCAG 2.2 AA, responsive layouts, realistic states, maintainable code, recoverable async jobs, observable errors, documented privacy and security. Proposed target LCP ≤2.5 s; 10k embeddings search end-to-end ≤3 s; metadata API ≤500 ms; 50 concurrent users initial load scenario. These are targets, measure with agreed hardware and p95 where applicable.

## Release boundary
v1.0: web plus Android client; subscription/billing, iOS distribution, global search, unrestricted guest face search and custom model training out of scope. No identity verification or access by match alone. Actual acceptance depends on ROADMAP.md and testing evidence.
