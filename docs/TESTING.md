# Testing and Evidence Strategy

## Layers
Phase 00: structural validation only, manual doc review and environment audit. Phase 01+: unit tests with Pytest and agreed web runner, integration against disposable DB/Redis/storage, migration and contract tests; Playwright web E2E; Flutter analyze/test and emulator/device later. Use synthetic files or consented data in isolated storage. Never put personal dataset in CI. Security tests for two tenants and unauthorized grants, invalid sessions, expired invites, revoked permissions, ZIP traversal/bomb, SSRF and upload limits. Performance tests on documented data/hardware and actual service paths.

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
