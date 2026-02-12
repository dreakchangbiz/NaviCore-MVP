# Test Plan — Sprint 4: Integration & Release Candidate

## Category 1: Integration Tests (API & Data)
| TC ID | Type | Input | Expected |
| :--- | :--- | :--- | :--- |
| TC-INT-01 | Func | GET /api/lineage/stats/coverage (Seed DB: 10 tables, 5 in usage) | 200 OK. JSON: `{ total: 10, covered: 5, percentage: 50 }`. |
| TC-INT-02 | Func | POST /api/lineage/requests/accept (Request A) | 200 OK. Edge status updates to 'ACCEPTED'. `updated_at` refreshed. |
| TC-INT-03 | Negative | Invalid State Transition (Accept an already Accepted request) | 400/409 Error. "Request already finalized". |

## Category 2: End-to-End Workflow (Manual)
| TC ID | Type | Input | Expected |
| :--- | :--- | :--- | :--- |
| TC-E2E-01 | Workflow | Open "Requests" Tab -> Select Request -> Click "Analyze Impact" | Impact Tab activates. `table` param set to request's table. Graph loads. |
| TC-E2E-02 | Workflow | Click "Accept" on Request Detail | Toast: "Request Accepted". Auto-redirects to Impact Tab. Graph shows new edge immediately. |
| TC-E2E-03 | UX | Click Graph Node Header (Table Node) | Asset Drawer opens (or console log with correct ID if drawer not available). |
| TC-E2E-04 | Robustness | Render Graph with malformed data (Mocked) | App exceeds Error Boundary? UI shows "Graph Error" fallback, rest of app remains usable. |

## Category 3: Regression
| TC ID | Type | Input | Expected |
| :--- | :--- | :--- | :--- |
| TC-REG-01 | Regression | `npx tsx scripts/test-lineage-impact.ts` | All Sprint 3 Impact API tests pass. |
