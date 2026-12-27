# PIJAR Master Blueprint v1.0

Status: planning baseline; decisions proposed unless explicitly accepted. Name PIJAR is confirmed. Target product v1.0.0, first development version v0.1.0. All runtime features, licenses, costs, benchmarks and deployment remain unverified.

## Product
Find Your Moment — Temukan dirimu dalam setiap momen. Web-first event photography platform for photographers, organizers, universities, communities and clients. A user submits their own photo and receives candidates from a permitted gallery, not an identity determination. One eligible result may link directly to detail; multiple results to gallery; none to retry. Google sign-in and Drive import are separate. ZIP and public Drive link imports are core. Public link import may fail and requires OAuth fallback. Android via Flutter is planned after web stability; iOS is future, not release-blocking.

## Architecture
Next.js frontend, FastAPI modular backend, Redis/Celery worker, PostgreSQL + pgvector, private S3-compatible storage (MinIO development), ONNX model runtime, Docker Compose, Nginx, GitHub Actions. Proposed UI stack: TypeScript, Tailwind, Radix, Lucide, TanStack Query, Zod. ORM SQLAlchemy, Alembic migrations. CPU-first benchmark before GPU. Google login and Drive integrations are independent. Exact versions are decided with compatibility checks. API /api/v1 supports Flutter.

## User roles
Guest sees public info and invitation entrance; client uses authorized events; admin manages only their organization; superadmin controls global system without default biometric access. Authentication is required for search in initial release; secure guest access is future. Read AUTH_RBAC.md.

## Implementation path
Phase 00 documentation only; 01–13 build secure web and deploy; 14–16 build/test Android; 17 acceptance and release. ROADMAP.md is canonical for gates. No automatic cross-phase advancement. Model licensing, subject consent, access isolation and test evidence are hard gates.

Implementation order can follow technical dependencies with explicit scope approval. The canonical phase numbering and acceptance criteria continue to govern closure and release. Phase 07 implements import independently of the open Phase 05 artifact gate. [Dependency-based roadmap](ROADMAP.md#urutan-implementasi-berdasarkan-dependensi)

## Visual identity
Warm editorial photography. Canvas #F7F5EF, Primary #242923, Accent #B77C42, Muted #77776D, Border #DEDAD0. Manrope interface, candidate editorial serif display and Geist Mono data. No generic gradients or excessive decorations. Mobile-first, accessible and lightweight. Brand assets, font licensing and exact design remain open.

## Document map
PRD.md requirements; ARCHITECTURE.md system; DATABASE.md logical schema; API_SPEC.md contracts; AI_PIPELINE.md model workflow; MODEL_LICENSES.md adoption gate; DATASET_GUIDE.md evaluation; DESIGN_SYSTEM.md tokens; UI_UX_GUIDELINES.md pages; AUTH_RBAC.md rights; GOOGLE_INTEGRATION.md integrations; PRIVACY.md and THREAT_MODEL.md safeguards; TESTING.md metrics and evidence; DEPLOYMENT.md environments; adr/ decisions; ROADMAP.md gates. Root AGENTS.md and PROMPT.md govern Codex; TASKS.md and PROGRESS.md track status.

## Open decisions
Owner identity and branding/domain/trademark; repository license; supported model artifacts and license; hardware/VPS and budget; actual retention, limits and consent templates; Google scopes and review; threshold calibration; whether commercial subscription, iOS and guest search are future releases. None should be silently finalized.
