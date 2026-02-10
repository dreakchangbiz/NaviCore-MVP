# Test Plan — Sprint 2: AI Assist & Evidence & Governance

## Category 1: AI Assist Component (UI)
| TC ID | Type | Input | Expected |
| :--- | :--- | :--- | :--- |
| TC-AI-01 | Func | Paste valid SQL, click Parse | Edge preview table renders with Adopt/Edit/Discard buttons |
| TC-AI-02 | Func | Click Adopt on edge row | DB row created: `lineage_edges` contains row with correct `source_table`, `source_column`, `target_table`, `target_column`, `status=DRAFT`, `request_id` matches. Table refreshes to reflect new edge. |
| TC-AI-03 | Func | Click Discard on edge row | Row removed from preview, no DB write (edge count unchanged) |
| TC-AI-04 | Negative | Fallback used (gibberish SQL) | API response contains `fallback_used: true`. UI renders ⚠️ badge with warning text. Frontend and backend values are consistent. |
| TC-AI-05 | Negative | Empty SQL | Parse button disabled (no API call fired) |

## Category 2: Evidence API
| TC ID | Type | Input | Expected |
| :--- | :--- | :--- | :--- |
| TC-EV-01 | Func | POST /edges/:id/evidence (valid edge) | 200, `EvidenceResponse` with `sample_rows.source[]`, `sample_rows.target[]`, `match_count >= 0`, `generated_at` (ISO) |
| TC-EV-02 | Func | Verify evidence persisted | `lineage_evidence` row exists with correct `edge_id`, `query_used` (non-empty SELECT), `sample_data` (valid JSON), `match_count` |
| TC-EV-03 | Negative | POST /edges/999/evidence (non-existent) | 404 + `errorCode=NOT_FOUND` |
| TC-EV-04 | Security | Generated query contains INSERT/DROP | 422 + `errorCode=VALIDATION_FAILED`. Query rejected before execution. |
| TC-EV-05 | Perf | Query exceeds 10s timeout | 504 + `errorCode=TIMEOUT` |
| TC-EV-06 | Security | SQL is UPDATE/DELETE (non-SELECT DML) | 422 + `errorCode=VALIDATION_FAILED`. Regex guard rejects before DB execution. |

## Category 3: Governance (Gate 1 Validation)
| TC ID | Type | Input | Expected |
| :--- | :--- | :--- | :--- |
| TC-GOV-01 | Func | Preconditions: ≥1 accepted edge + `evidence.match_count > 0` + source/target tables in `metadata_assets` + `updated_at` within 24h | `validateLineageForGate1()` returns `passed=true`, `failures=[]`, `snapshotHash` non-empty |
| TC-GOV-02 | Negative | 0 edges in DB | `passed=false`, `failures` includes `'No valid edges'` |
| TC-GOV-03 | Negative | Edge with empty `source_column` | `passed=false`, `failures` includes `'Invalid edge'` |
| TC-GOV-04 | Negative | Edge `updated_at` older than 24h | `passed=false`, `failures` includes `'Stale lineage'` |
| TC-GOV-05 | Negative | Source/target tables not in `metadata_assets` | `passed=false`, `failures` includes `'Unregistered tables'` |
| TC-GOV-06 | Func | Snapshot hash generated | `snapshotHash` is 64-char hex string (SHA-256) |
| TC-GOV-07 | Integrity | Run `validateLineageForGate1()` twice on same data → same hash. Then add/remove an edge → hash changes. | Deterministic on identical input; changes on mutation. |

## Category 4: Regression
| TC ID | Type | Input | Expected |
| :--- | :--- | :--- | :--- |
| TC-REG-01 | Regression | `npx tsx scripts/test-lineage-api.ts` | All tests in suite pass (exit code 0) |
| TC-REG-02 | Regression | `npx tsx scripts/test-lineage-parser.ts` | All tests in suite pass (exit code 0) |
