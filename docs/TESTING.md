# Testing and Evidence Strategy

## Layers
Phase 00: structural validation only, manual doc review and environment audit. Phase 01+: unit tests with Pytest and agreed web runner, integration against disposable DB/Redis/storage, migration and contract tests; Playwright web E2E; Flutter analyze/test and emulator/device later. Use synthetic files or consented data in isolated storage. Never put personal dataset in CI. Security tests for two tenants and unauthorized grants, invalid sessions, expired invites, revoked permissions, ZIP traversal/bomb, SSRF and upload limits. Performance tests on documented data/hardware and actual service paths.

## Safe database test output

Test images use line-only pytest tracebacks by default and redact configured credentials from failure and collection reports. Keep output capture on when testing connections. Start the disposable database and wait for health before invoking its suite. Avoid printing resolved Compose configuration, environment values or raw database driver diagnostics. Phase 02 tests and the auth-browser stack use dedicated test database credentials. Phase 01 migration uses the separate test administrator while the existing connectivity check uses the scoped main application role. [Local database rotation](../SECURITY.md#postgresql-credential-rotation)

## Phase 01 commands

Run the [local stack](DEPLOYMENT.md) first. From the repository root in PowerShell:

```powershell
docker compose --profile test config --quiet
docker compose --profile test build phase01-tests
docker compose --profile test run --rm phase01-tests
python scripts/test_db_persistence.py

Push-Location apps/web
npm.cmd ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run format
npm.cmd test
Pop-Location
```

The test profile uses real PostgreSQL, Redis, Celery and MinIO. The reversible migration test uses the dedicated database `pijar_phase01_test` on `postgres-test`. The persistence test inserts a synthetic row, restarts only `postgres-test`, verifies the value and removes the fixture. Storage tests use uniquely named text objects and check anonymous denial. Set `PIJAR_BROWSER_CHANNEL=msedge` to use Edge and `PIJAR_WEB_TEST_URL` for a custom web port. Browser tests cover 320, 390 and 1440 px, keyboard focus, landing components, navigation, actual API connectivity and axe checks.

For backend unit tests on Windows without activating a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --require-hashes -r services/api/requirements-test.lock
Push-Location services/api
..\..\.venv\Scripts\python.exe -m pytest -q tests
Pop-Location
```

The runtime lock is generated from `services/api/requirements.in`; the test lock is constrained by the runtime lock. Review both when changing direct dependencies. Use `npm ci` for the web lock. Stop a host `next dev` process before `npm ci` on Windows because native modules can be held open.

The original `scripts/validate_foundation.py` checks the Phase 00 artifact shape and intentionally flags runtime files. The Phase 00 evidence in [VALIDATION.md](../VALIDATION.md) remains historical. Phase 01 uses the commands above.

## Phase 02 commands

Keep the regular local stack available. Use the `test` profile for the migration cycle and signed Google protocol fixtures. The auth test database is a disposable PostgreSQL service with its own tmpfs and an application login. The Phase 02 suite checks login, cookie rotation, invalid state/nonce/signature/issuer/audience/expiry, email collisions, logout, revoked sessions, CSRF, redirect allowlisting, permission and tenant denial, foreign keys and account persistence. The isolated Playwright test checks that profile labels distinguish the global role, portal access and active organization grants, including exclusion of a disabled membership and accessibility at 320 px. The main API has no fixture login endpoints.

```powershell
docker compose --profile test config --quiet
docker compose --profile test build phase01-tests phase02-tests
docker compose --profile test run --rm phase02-tests
docker compose up -d --build --wait --wait-timeout 180
docker compose --profile test run --rm phase01-tests
docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --wait auth-browser-web

Push-Location apps/web
$env:PIJAR_TEST_GOOGLE_UNCONFIGURED = '1' # Use only when the development OAuth client is unconfigured.
$env:PIJAR_AUTH_BROWSER_URL = 'http://localhost:3102'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
Pop-Location

docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser stop auth-browser-web auth-browser-api
docker compose --profile test stop postgres-auth-test
```

Run the Phase 02 backend suite before the isolated browser services to initialize the schema and the synthetic owner. Browser tests send random fixture values through a private subprocess pipe. Only their digests enter the test database. The browser test stack uses the real API and web images at a separate loopback port. Keep these fixtures out of the normal database. With Google credentials configured, manually verify consent, account creation, returning sign-in and logout as described in [Google setup](GOOGLE_INTEGRATION.md). Report the live result independently from fixture results.

For the local live acceptance gate, match the authorized account and organization grants against read-only PostgreSQL results. For the owner, record the portal before and after logout and Google re-login. For the designated client, record the client portal and both privileged-portal denials. Correlate with `login.success`, `logout`, and `access.denied` in the audit table. Record outcomes and timestamps without copying session cookies, authorization codes or callback URLs containing query strings.

For an acceptance audit on an existing local stack, use `docker compose start` to resume its current containers when needed. Build test images and run the suites against the disposable databases. Use `PIJAR_WEB_TEST_URL` and `PIJAR_AUTH_BROWSER_URL` set to `http://localhost:3102` to test the current web image with the isolated API. Use `PIJAR_TEST_GOOGLE_UNCONFIGURED=1` for the disabled-button case on that stack. Synthetic configuration for the enabled-button case belongs only on the isolated API. For Phase 00 regression, run the structural validator on an archive of checkpoint `fdd7427`. The starter-only checks flag runtime files on a later working tree by design.

The [Phase 02 closure audit](../VALIDATION.md#phase-02i--closure-audit) records the five responsive widths, screenshot comparisons, live role evidence and automated regression results. The [progress record](../PROGRESS.md#phase-02i-closure-audit) contains the commands used.

## Phase 03 commands

Use the existing disposable auth database for the Phase 02 and 03 API suite. Its migration test downgrades Phase 03 to `0002_identity_and_rbac`, verifies a synthetic account and membership still exist, and reapplies Phase 03. Stop the isolated API before a rerun that rewinds its schema.

```powershell
docker compose --profile test build api web phase01-tests phase02-tests
docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py
docker compose --profile test run --rm --no-deps -T phase01-tests
python scripts/test_db_persistence.py
docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --no-build --wait auth-browser-web

Push-Location apps/web
$env:PIJAR_WEB_TEST_URL = 'http://localhost:3102'
$env:PIJAR_AUTH_BROWSER_URL = 'http://localhost:3102'
$env:PIJAR_TEST_GOOGLE_UNCONFIGURED = '1'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run format
npm.cmd test -- --output <temp-dir>
Pop-Location
```

### Manual acceptance on the local stack

The audited local stack at `http://localhost:3100` is already on Phase 03. Start with the manual checklist below. For another local stack, apply the forward migration only when authorized and with PostgreSQL healthy. The commands below retain the running database and volumes. [Runtime evidence](../PROGRESS.md#phase-03-local-runtime-verification)

```powershell
docker compose build api web
docker compose run --rm --no-deps migrate alembic upgrade 0003_event_and_album
docker compose up -d --no-build --no-deps --wait api web
```

1. Sign in as ADMIN and open `http://localhost:3100/admin/events`. Create a draft in an organization you manage. Check required fields, slug validation and duplicate slug feedback within the same organization.
2. Open the event. Create and rename albums, publish the event and issue a limited invitation. Verify that the copy action and QR point to the same `/invite` entry. On another device, use an authorized development origin the device can reach.
3. Open the invitation in a separate browser session as CLIENT. Complete Google sign-in in the same tab, redeem the invitation, and open the event and its albums from `http://localhost:3100/client/events`.
4. With an account outside that event grant, open the same event URL and verify that access is denied. Use Admin accounts from two test organizations to verify that an event or album ID does not permit cross-tenant management.
5. Revoke the invitation, then refresh the participant event page and try the link again. Check expiration and usage limits with disposable invitations. Verify that archiving a published event hides it from participants.
6. Delete a synthetic album and event using the confirmation controls. Recheck mobile and keyboard navigation, empty states and error feedback. Record the account roles and outcomes with approximate local times. Keep invitation tokens and session cookies out of the report.

The owner reported completing the Phase 03 manual walkthrough on 2026-12-27 WIB. The closure audit records the scope of that report, the isolated browser evidence and the read-only observations from the main stack. Use the checklist above when rerunning manual acceptance. [Closure matrix](../VALIDATION.md#phase-03--event-and-album-management)

## Phase 04 commands

Run the combined backend suite against the disposable auth database before starting its browser worker. The tests exercise image/ZIP ingestion, tenant and photo authorization, private MinIO data, upload limits, malformed or unsafe ZIP entries, deduplication and retry. The storage fault is injected in the isolated integration test to exercise the retry boundary.

```powershell
docker compose --profile test build api phase02-tests phase01-tests
docker compose build web
docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py
docker compose --profile test run --rm --no-deps -T phase01-tests
python scripts/test_db_persistence.py
docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --no-build --wait auth-browser-api auth-browser-web auth-browser-worker

Push-Location apps/web
$env:PIJAR_WEB_TEST_URL = 'http://localhost:3102'
$env:PIJAR_AUTH_BROWSER_URL = 'http://localhost:3102'
$env:PIJAR_TEST_GOOGLE_UNCONFIGURED = '1'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run format
npm.cmd test -- --output <temp-dir>
Pop-Location
```

Playwright sends a synthetic PNG through the production web proxy and polls actual upload state while Celery processes it. The fixture account checks private and shared states, thumbnail delivery, visibility revocation, and the existing invitation flow. Its Redis broker uses a separate logical database. The worker connects to disposable PostgreSQL and confines its objects to the test namespace. The test browser does not use live Google sign-in.

### Phase 04 manual walkthrough

The owner reported completing the Phase 04 manual checks on 2026-12-27 WIB. The closure matrix records this report alongside separate automated and read-only runtime evidence, including the completed synthetic JPEG/PNG ZIP probe. Use the checklist below for later reruns. [Closure matrix](../VALIDATION.md#phase-04--photo-upload-pipeline)

1. Sign in as an authorized organization ADMIN and open `/admin/events`. Open an event and an album, then select **Unggah dan kelola foto**.
2. Use authorized or synthetic JPEG/PNG files and a small ZIP. Confirm the authority checkbox. Leave participant visibility unchecked on the first upload. Observe queued/running state and the server's final counts.
3. Upload a copy in the same event. Verify the duplicate count and the original photo's album and visibility. Confirm that an unsupported file or ZIP receives clear feedback.
4. Share a ready photo with participants. Sign in as an invited CLIENT, open `/client/events`, select the published event, then **Lihat foto album**. Confirm only shared photos appear. Hide a photo or revoke its invitation and reload to verify that access ends.
5. Repeat from a narrow viewport and with the keyboard. Observe any retry action after a recoverable failure. Keep filenames, photo contents, invitation tokens and session details out of the report.

## Phase 05A isolated runtime walkthrough

The test build uses `http://localhost:3102/admin/events` and `http://localhost:3102/client/events`. Runtime provider registration is empty. The browser fixture supplies disposable logins and synthetic uploads. The main PIJAR service at port 3100 keeps its previously accepted build.

Run from the repository root in PowerShell. Start the main Redis and MinIO services through the existing local startup first if they are down.

```powershell
docker build --target runtime -t pijar-phase05a-api:local -f services/api/Dockerfile .
docker build -t pijar-phase05a-web:local apps/web
docker compose --profile test build phase02-tests
docker compose --profile test up -d --no-build --wait postgres-auth-test
docker compose --profile test run --rm --no-deps -T phase02-tests sh -ec 'POSTGRES_USER="$PIJAR_TEST_POSTGRES_USER" POSTGRES_PASSWORD="$PIJAR_TEST_POSTGRES_PASSWORD" alembic upgrade head'
$env:PIJAR_TEST_PYTHON_IMAGE = 'pijar-phase05a-api:local'
$env:PIJAR_TEST_WEB_IMAGE = 'pijar-phase05a-web:local'
docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser up -d --no-build --wait auth-browser-web auth-browser-api auth-browser-worker
$env:PIJAR_WEB_TEST_URL = 'http://localhost:3102'
$env:PIJAR_AUTH_BROWSER_URL = 'http://localhost:3102'
$env:PIJAR_TEST_GOOGLE_UNCONFIGURED = '1'
Push-Location apps/web
npm.cmd test -- catalog.spec.ts --headed
Pop-Location
```

1. In the Admin event fixture, open the album photo controls after the synthetic upload completes.
2. Expand **Status indexing** using Tab and Enter. Check the explicit unavailable-model message, the empty job history and the absence of an enqueue action.
3. In the participant event fixture, confirm only shared photos appear. Check that no indexing status control is offered to the participant.
4. Observe invitation revocation and confirm the participant loses access. Keep all session details and invitation values out of the report.

Run `docker compose -f compose.yaml -f compose.auth-test.yaml --profile auth-browser stop auth-browser-web auth-browser-api auth-browser-worker postgres-auth-test` when finished. This walkthrough uses no live Google sign-in and performs no actual face inference. See [Phase 05A automated evidence](../VALIDATION.md#phase-05a--model-agnostic-infrastructure).

## Phase 07 Drive import verification

See the [master functional audit](FUNCTIONAL_AUDIT.md) for the cross-phase command log, regression results, and manual Google walkthrough. The Drive browser fixture covers cancellation, consent reset, pagination, destination validation and connection feedback after disconnect.

Use disposable PostgreSQL for the backend suite. `integration/test_phase07.py` injects a fake Google HTTP transport with real PostgreSQL, private MinIO storage, and the shared photo worker. Playwright's Drive spec uses browser HTTP fixtures to verify selection and progress, with real isolated PIJAR sessions. Keep those results separate from any Google account or Picker walkthrough.

The catalog spec uses an unconfigured Drive backend to verify typing and pasting into the link field with Preview disabled. The browser fixture in the Drive spec verifies hover, a failed request, recovery and the pending state during an actual browser request before checking import progress.

```powershell
docker compose --profile test up -d --no-build --wait postgres-auth-test
docker compose --profile test build phase02-tests
docker compose --profile test run --rm --no-deps -T phase02-tests python -m pytest -q --tb=line -p no:cacheprovider tests integration/test_phase02.py integration/test_phase03.py integration/test_phase04.py integration/test_phase05a.py integration/test_phase07.py
```

### Live Google Drive walkthrough

1. Sign in as a PIJAR organizer and open a dedicated test event under `http://localhost:3100/admin/events`. In its album, expand **Unggah dan kelola foto** and check all three **Jenis unggahan** choices. Select **Import melalui link Google Drive**. If disabled, verify the on-screen instructions and apply the [Cloud configuration](GOOGLE_INTEGRATION.md#phase-07-google-cloud-setup). The separate `http://localhost:3100/admin/import/drive` workspace can also select an event and album.
2. In **Tautan publik**, preview an authorized public test image and then a folder with multiple images. Use a folder or resource-key link if available. Check that available thumbnails open in an enlarged view. Try **Pilih semua foto** and **Batalkan semua** and check the count and total. Choose only a subset, confirm authority to import, and start the job. Open **Riwayat import**, then check the photo and its thumbnail in the destination album. Confirm its default visibility is private.
3. Import the same photo again to verify deduplication. Preview a file with an unsupported format, a restricted download, and an invalid link. Verify helpful feedback. Revoke permission on an unused test file between preview and processing and observe the denied item status.
4. Connect a Drive test account and use Picker to select an explicitly permitted private file. Check authorized import and test a folder with children that were not explicitly granted. Disconnect Drive and verify that new authorized access requires reconnecting. Where available, record status during a transient failure or quota backoff and an eligible retry.
5. Sign in with a Client and an Admin from another organization. Verify neither can access the first organizer's import state or album. Recheck the Google sign-in flow and direct photo/ZIP upload. Share test passes, unexpected messages and approximate times without tokens, resource keys, personal photos, or full callback URLs.

The mock suite covers rate limiting deterministically. A live test does not need to exhaust a Google quota.

## Phase 08B UI foundation

Run the production frontend checks from `apps/web`. Use the isolated Compose browser stack on port 3102 for the complete suite and the database fixtures described under [Phase 07 Drive import verification](#phase-07-drive-import-verification). `design-system.spec.ts` checks computed token contrast and verifies that the production preview URL returns a not-found response. Existing browser suites cover the public site and session-aware role portals at 320, 360, 390, 768, 1024, 1440 and 1920 px. For the preview itself, start `npm.cmd run dev -- --port 3113` in `apps/web` and run the targeted test with `PIJAR_WEB_TEST_URL=http://127.0.0.1:3113` and `PIJAR_DESIGN_PREVIEW=1`. Unset the preview flag for production tests.

The component preview and authorization/Drive Playwright cases use synthetic data. Save screenshots outside Git. Record live Google checks separately and never copy real session cookies, Drive links or private user photos into artifacts.

### Manual checklist for 08B

1. Open `http://localhost:3100` at mobile and desktop widths. Check the photograph, the main sign-in action, the header status link, and layout at 360, 390, 768, 1024, 1440 and 1920 px. Use Tab and Enter on **Lompat ke konten**.
2. Open `/login`. Confirm hover is idle. Start Google Sign-In with an authorized test account, then verify a real pending state, redirect to the effective portal, the logo destination, refreshed navigation, and **Keluar**. Repeat with one authorized test account per role if available. Verify an organization Admin has no Superadmin access.
3. In a permitted test album, confirm inputs, file picker, consent checkboxes, status messages and pagination work via keyboard. With an authorized Drive test image, open its thumbnail dialog, close with Escape and then with **Tutup**, and verify focus returns to the opener. Check progress and already-available retry/recovery behavior. Use the [live Drive checklist](#live-google-drive-walkthrough) for a full provider test.
4. Start the development preview and review control, disabled, status and dialog examples. Verify `/design-system` on the production Compose web responds with 404. Review a keyboard walkthrough with reduced motion and use a screen reader on the login messages and dialog if available.

## Phase 08C public and authentication redesign

Run `npm.cmd test -- --workers 1` from `apps/web` against the isolated Compose browser fixture at port 3102. `public-states.spec.ts` adds the seven-width state matrix, a status failure-and-recovery HTTP fixture, and an image reservation check that delays the optimized image response. `catalog.spec.ts` checks malformed and revoked invitation messaging against the isolated flow. Google OAuth redirects and callback errors, role navigation, event/album/photo and Drive regressions remain in their existing suites. [Commands and results](../VALIDATION.md#phase-08c--public-and-authentication-redesign)

### Manual checklist for 08C

1. Open `http://localhost:3100` at 390 px and at desktop width. Check the login/portal CTA, **Cara kerja**, privacy section and status links. Use Tab, Enter and the skip-to-content link. Check that the picture retains its frame on a slow connection.
2. Go to `/login`. Check the return and privacy links, the disabled or pending state where relevant, and the session-ended message when a signed-in idle session expires. Sign in with a permitted Google test account, verify the role destination, then log out and switch accounts. Check the profile access links, global role, memberships and actual session expiry.
3. With an authorized test invitation, verify the same-tab Google return and the participant link. Test an expired invitation with a separate test record. Verify that a malformed link gives help to reopen the original link and that an inactive invitation asks the participant to contact the organizer. Keep full invitation URLs out of reports.
4. Check `/access-denied`, an unknown path and `/status`. Verify the displayed recovery actions. For a service outage drill, use an isolated environment. Use a keyboard and a screen reader to review feedback announcements without disclosing personal credentials or private photo URLs.

## Phase 08D workspace regression

Run the static frontend checks and the Docker browser fixture from the earlier Phase 07/08 setup. At `PIJAR_WEB_TEST_URL=http://localhost:3102` and `PIJAR_AUTH_BROWSER_URL=http://localhost:3102`, run `npm.cmd test -- --workers 1` from `apps/web`. `auth.spec.ts` verifies the workspace layout, focus after section navigation, same-session logo navigation, profile, logout and role limits. `catalog.spec.ts` verifies the Admin event flow, scoped album snapshot, photo preview, consent, private access and destructive confirmations. `drive.spec.ts` verifies authorized and unconfigured states using browser fixtures. Privilege, event isolation, object privacy and persistence also have backend integration coverage. [Commands and results](../VALIDATION.md#phase-08d--admin-and-superadmin-workspaces)

### Manual checklist for 08D

1. Sign in to `http://localhost:3100` with authorized Admin, Superadmin and Client test accounts in separate sessions. Check the PIJAR logo, current sidebar destination, breadcrumb, profile and logout. Refresh before logout and confirm the session stays active. An organization Admin must not reach `/superadmin`; a Client must not reach `/admin`.
2. On `/admin`, review the authorized organizations and events. Pick an event and album in **Pantau album** and compare the figures and states with the album and import details. On `/admin/events`, try the title and status filters, pagination and draft creation. Edit, publish and archive a disposable test event. Check that a draft or archived event cannot issue a new invitation.
3. Add and rename an album. Use a JPEG/PNG and a synthetic ZIP, review selected file sizes and permission, then verify queue, progress, ready, duplicate and rejected counters. Enlarge a private thumbnail using a keyboard and use Escape to close it. Check that sharing and hiding the photo changes access for eligible participants. Do not capture private originals or participant data in screenshots.
4. On `/admin/import/drive`, verify the selected event and album, public link, authorized connection and Picker with approved test files. Try an unconfigured or denied source in an isolated stack. Try **Pilih semua foto**, **Batalkan semua** and **Batalkan tinjauan** separately. Selection and consent must reset as described. Confirm an already-submitted import still progresses. Look at file results and retry only when offered by actual status. [Full live Drive checklist](#live-google-drive-walkthrough)
5. Publish the test event, create a bounded invitation and test copy/QR privately. Redeem as an eligible participant, then inspect the view as a different participant with no grant. Cancel a revoke confirmation and verify the original invitation still works. Reopen and confirm revocation. The invited account should lose access. Cancel and confirm album/event removal using disposable fixture data only.
6. Check `/superadmin`. Compare API readiness with `/status`, confirm capability labels match the account and verify that Admin-only links are absent. Navigate **Hak akses** by keyboard and check focus on the destination.
7. Review 320, 360, 390, 768, 1024, 1440 and 1920 px. Check focus, reflow, gallery, dialogs, file controls, and retry/error feedback. Try keyboard cancellation before a destructive request and a reduced-motion preference. Where available, verify feedback with a screen reader. Record live Google and device observations separately from fixture outcomes.

## AI evaluation
Record artifact hash/version, dataset split and number of identities/pairs, threshold, quality rules and failures. Precision=TP/(TP+FP), Recall=TP/(TP+FN), F1=2PR/(P+R), FMR=false accepts/impostor attempts, FNMR=false rejects/genuine attempts. Define denominators and unknown/no-face handling; include ranking recall@K and error cases. Measure actual p50/p95 end-to-end search including query preprocessing, not just DB time. No simulated numbers as actual performance.

| Metric | Planning target |
|---|---|
| Public landing LCP | ≤2.5 s |
| Search end-to-end, 10k embeddings | ≤3 s (p95 proposed) |
| Metadata API | ≤500 ms (p95 proposed) |
| Concurrent requests | scenario 50 users initially |
| Gallery page | 24–48 images nominal |
| Memory/CPU/indexing duration | benchmark and set thresholds after baseline |

## Evidence template
Phase / date / environment / commit / command / expected / actual / status / evidence path / blocker / next action. Status PASS, FAIL, NOT RUN, BLOCKED or PARTIAL. PASS only actual verification. Known noncritical deviations need approval; critical unresolved issues block release. See ROADMAP.md for each specific phase gate.


## Manual checklist for 08E

Use only synthetic photos or originals with documented permission. On a physical phone, use a PIJAR environment accessible from the device with appropriate OAuth/cookie configuration. The main development origin `http://localhost:3100` points to the machine running PIJAR.

1. In the Admin event workspace, prepare two published events and separate invitations for Client A and Client B. Create albums with one private photo and at least two shared photos. Keep download permission off initially.
2. Open an invitation as a guest. Finish Google sign-in in the same tab using the designated account. Accept the invitation and confirm PIJAR opens that event. Reopen a valid invitation with existing access. Check the recovery message for a malformed, expired or revoked link.
3. Open **Acara saya**, switch albums and open a thumbnail. On desktop use arrows, Tab and Escape, then check that focus returns to the opener. On a phone swipe left/right, use the visible arrows and close the viewer. Check that reloading preserves the session.
4. Confirm that shared photos can be previewed before original download is enabled and that private photos remain absent. Visit the other account's event and album URLs with both accounts. Check the denied state for privileged portals.
5. Grant download for one shared photo in the Admin album. Read the EXIF/GPS notice, then confirm. Try the bulk control for additional shared photos. From the Client tile and viewer, save an original and compare it with the source file including dimensions and metadata as appropriate.
6. Select two photos and prepare a ZIP. Confirm that acceptance clears the selection. Select another combination while the first ZIP is listed. Use **Pilih semua** and **Kosongkan pilihan** and verify that previously prepared ZIPs remain available. Check queued/running/ready states and confirm that the archive contains only eligible originals. For a multi-part album, save each part separately. For a request over the total part count, use smaller page selections. If preparation fails, confirm that the current selection remains available.
7. Revoke permission while the Client still has a ready file link. The next original or ZIP request must fail. Check that thumbnails still appear until visibility is revoked or the participant grant is withdrawn. Confirm that signing out makes subsequent private requests unavailable.
8. Check saving from desktop and mobile, the browser download progress/manager, an unavailable thumbnail, and the expired-download message. Never include private photos, OAuth fragments or cookies in issue screenshots.

For the ZIP reset hotfix, start a ZIP and open **Batalkan semua ZIP** while it is queued or ready. Close the confirmation and verify that the ZIP remains available, then confirm cancellation. Repeat with zero selected photos and another ZIP created in the same album. Confirm the zero count, disabled **Siapkan ZIP**, removal of the cancelled save action, denial of the old delivery link and continued access to permitted single originals. Start a new ZIP without reloading. With the network unavailable, confirm the error remains actionable and successful cancellation is shown only after the server confirms a retry.

For the independent ZIP lifecycle, prepare ZIPs for all nine photos, a selection of three and one photo. Verify the contents of each file. Look for independent ready and cancel actions. Cancel a single job and confirm that the other ZIPs remain available. Refresh, then sign out and sign back in to confirm the same account can recover its remaining ZIPs. Double-click preparation, then separately simulate a lost creation response and retry. Each preparation intent should produce a single accepted set of parts.

The isolated regression covers disposable PostgreSQL with two Client grants, private MinIO, mock external Google endpoints where applicable, and a real Celery worker for browser ZIP tests. Record live Google and physical-device cases separately. [Validation](../VALIDATION.md#phase-08e--client-gallery-and-original-downloads)
