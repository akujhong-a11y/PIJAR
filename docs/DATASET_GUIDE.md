# Dataset Collection and Evaluation Guide

Training from scratch is not required for initial release. Use a suitable pretrained artifact after licensing review, and collect own dataset for testing/calibration. No real dataset is included.

## Collection and partition
Collect only volunteered, consented images with documented permitted scope and withdrawal mechanism. Do not scrape web faces or take public Drive availability as permission. Use separate consented test events, avoid client production images for experiments. Include multi-person photos, pose, distance, lighting, eyewear, varied resolution, negative pairs and visually similar distinct participants. Avoid unnecessary sensitive metadata; assign pseudonymous subject IDs locally. Split by subject/event as appropriate to prevent leakage, and keep query and gallery image captures separate. Choose threshold on calibration split, measure on held-out test split. No data augmentation presented as independent people.

| Target stage | Proposed photos | Purpose |
|---|---:|---|
| Initial | 50–100 | Pipeline smoke test |
| Small | 500 | Baseline errors |
| Medium | 1,000–5,000 | Variation and calibration |
| Large | 10,000+ | Load/scale scenario |

Counts are planning goals, not evidence. Document actual participant count, positive/negative pairs, model hash, image conditions, split rules, consent version and metrics. Track labels in protected local manifest (photo ID, pseudonymous subject IDs, split, eligibility), never Git; no real names. Dataset paths raw/, processed/, evaluation/ are ignored except placeholders/readme. Revoke/remove participant data and derivatives, reconcile exported results and backups according to policy. Use synthetic non-person fixtures for ingestion/security tests where possible.
