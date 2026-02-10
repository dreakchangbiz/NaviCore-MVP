# Implementation Plan — Lineage Maintenance (Phase 1)

## Goal

Re-implement `/lineage` as a **demand-driven lineage maintenance system**:
**Business requests** → **IT implements (Manual / AI / Hybrid)** → **SQL sampling evidence** → **Business accepts with evidence**.

## Design Decisions

| Decision | Choice |
|----------|--------|
| Evidence | SQL sampling; use request conditions if provided |
| Granularity | Column-level |
| Scope | Phase 1: single data source |
| Reports | Virtual node (`REPORT` type, 📊 icon) |
| Asset Detail | Add Where Used tab |
| Graph filter | Checkbox ACCEPTED/DRAFT; same view for all roles |
| Rejection | **Biz** makes reject decision; **IT** owns rework strategy (modify same edges or rebuild) |
| Request:Edges | One-to-many |
| Notifications | MVP: none |
| Roles | UI dropdown toggle, no RBAC |

---

## API Contracts (Gate 1 R2 — Gap #1)

### Status Enums

**`lineage_requests.status`**: `OPEN` | `IN_PROGRESS` | `PENDING_ACCEPTANCE` | `ACCEPTED` | `REJECTED`

**`lineage_edges.status`**: `DRAFT` | `SUBMITTED` | `ACCEPTED` | `REJECTED`

### Request State Machine

```mermaid
stateDiagram-v2
    [*] --> OPEN: Business creates
    OPEN --> IN_PROGRESS: IT assigns (PATCH)
    IN_PROGRESS --> PENDING_ACCEPTANCE: IT submits (POST /submit)
    PENDING_ACCEPTANCE --> ACCEPTED: Business accepts (POST /accept)
    PENDING_ACCEPTANCE --> REJECTED: Business rejects (POST /reject)
    REJECTED --> IN_PROGRESS: IT re-works (PATCH)
```

| Transition | Who | Endpoint |
|------------|-----|----------|
| OPEN → IN_PROGRESS | IT | `PATCH /api/lineage/requests/[id]` |
| IN_PROGRESS → PENDING_ACCEPTANCE | IT | `POST /api/lineage/requests/[id]/submit` |
| PENDING_ACCEPTANCE → ACCEPTED | Biz | `POST /api/lineage/requests/[id]/accept` |
| PENDING_ACCEPTANCE → REJECTED | Biz | `POST /api/lineage/requests/[id]/reject` |
| REJECTED → IN_PROGRESS | IT | `PATCH /api/lineage/requests/[id]` |

### Edge Status Lifecycle

When request is submitted, all edges → `SUBMITTED`.
When request is accepted, all edges → `ACCEPTED`.
When request is rejected, all edges → `REJECTED` (IT can then edit and resubmit → `DRAFT`).

> [!IMPORTANT]
> **Atomic Transactions**: `submit`, `accept`, and `reject` endpoints MUST wrap request status update + batch edge status update in a **single DB transaction**. If any edge update fails, the entire operation rolls back and returns 500.

### Evidence Response Schema

```typescript
interface EvidenceResponse {
  edge_id: number;
  query_used: string;          // The SQL executed (SELECT only)
  sample_rows: {
    source: Record<string, any>[]; // Source table sample (max 50 rows)
    target: Record<string, any>[]; // Target table matching rows (max 50 rows)
  };
  match_count: number;         // Total matching row count
  generated_at: string;        // ISO timestamp
}
```

> [!IMPORTANT]
> **Evidence Query Safety**: `generateEvidenceQuery` MUST only produce `SELECT` statements. The evidence API enforces:
> - Query must start with `SELECT` (regex guard, reject anything else)
> - Row cap: `LIMIT 50` appended if not present
> - Query timeout: 10 seconds (prevent expensive full-table scans)
> - No DDL/DML allowed (INSERT/UPDATE/DELETE/DROP blocked)

### Error Codes → HTTP Status

| Error Code | HTTP | When |
|------------|------|------|
| `VALIDATION_FAILED` | 422 | Zod schema validation fails on AI output |
| `FORMAT_ERROR` | 422 | AI returns non-JSON |
| `SQL_TOO_LONG` | 413 | Input SQL > 10KB |
| `RATE_LIMITED` | 429 | IP exceeds 10 req/min |
| `TIMEOUT` | 504 | AI response > 30s |
| `MODEL_ERROR` | 502 | Gemini API error |
| `INVALID_TRANSITION` | 409 | Illegal state transition |
| `NOT_FOUND` | 404 | Request/Edge ID not found |
| `FALLBACK_USED` | 200 | Success but used fallback parser (warning in response body) |

---

## Gate 1 Thresholds (Gate 1 R2 — Gap #2)

| Criterion | Threshold | Source |
|-----------|-----------|--------|
| Minimum edges | ≥ 1 valid edge | `lineage_edges` |
| Valid edge | `source_table`, `source_column`, `target_table`, `target_column` all non-empty | Runtime check |
| Tables exist | Source/target tables exist in **`metadata_assets`** (governance-governed assets, not raw `information_schema`) | `metadata_assets` lookup |
| Freshness | Updated within **24 hours** (configurable via `LINEAGE_FRESHNESS_HOURS` env var, default=24) | `lineage_edges.updated_at` |
| Evidence | ≥ 1 edge has evidence with `match_count > 0` | `lineage_evidence` |

---

## Fallback Parser Scope (Gate 1 R2 — Gap #3)

### Supported (deterministic regex)

| SQL Pattern | Extracted As |
|-------------|-------------|
| `SELECT ... FROM table` | Source node |
| `JOIN table ON ...` | Source node + edge to join target |
| `INSERT INTO table` | Target node |
| `CREATE VIEW name AS` | Virtual node (type=VIEW) |

### Not Supported (documented limitation)

- `MERGE` statements
- `UNION` with nested subqueries
- CTE chains (`WITH ... AS ... WITH ...`)
- Stored procedures / dynamic SQL

### Fallback Output Rules

- All edges produced by fallback have `confidence: 'LOW'`
- All edges have `created_method: 'AI_SCAN'` + `relation_type: 'AI_INFERRED'`
- Response includes `"fallback_used": true` warning flag
- Frontend displays ⚠️ badge: "AI 解析失敗，使用基礎解析器（準確度較低）"
- **0-edge result**: If fallback extracts nothing, return `{ nodes: [], edges: [], fallback_used: true, warnings: ["NO_EDGES_EXTRACTED"] }`. Frontend shows structured warning, not generic error.

---

## Rate Limiter Topology (Gate 1 R2 — Gap #4)

- **Phase 1 (MVP)**: In-memory Map-based IP rate limiter. **Single-instance only.**
- **Known limitation**: Multiple process replicas will have separate counters.
- **Phase 2 upgrade path**: Redis-backed rate limiter for multi-instance deployments.

---

## Sprint Plan

### Sprint 1 — Foundation & Reliability (P0)

**Scope**: DB tables, parse reliability, API security, core CRUD

#### Files

| Type | File | Change |
|------|------|--------|
| NEW | `scripts/create-lineage-tables.sql` | 4 tables — corrected DDL below |

**Corrected DDL (Gate 1 blocking fixes applied):**

```sql
CREATE TABLE lineage_edges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT,
  source_table VARCHAR(255) NOT NULL,
  source_column VARCHAR(255) NOT NULL,
  target_table VARCHAR(255) NOT NULL,
  target_column VARCHAR(255) NOT NULL,
  relation_type ENUM('FK','AI_INFERRED','MANUAL') DEFAULT 'MANUAL',
  status ENUM('DRAFT','SUBMITTED','ACCEPTED','REJECTED') DEFAULT 'DRAFT',  -- Gate 1 fix
  confidence ENUM('HIGH','MEDIUM','LOW') DEFAULT 'HIGH',                    -- Fallback tracking
  description TEXT COMMENT 'IT 撰寫的業務描述',
  created_method ENUM('MANUAL','AI_SCAN','HYBRID') DEFAULT 'MANUAL',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,  -- Gate 1 fix
  FOREIGN KEY (request_id) REFERENCES lineage_requests(id) ON DELETE SET NULL,
  UNIQUE KEY uk_edge (source_table, source_column, target_table, target_column, request_id)
);
```

> [!IMPORTANT]
> **Gate 1 Blocking Fixes:** Added `status` (edge lifecycle tracking) and `updated_at` (freshness check source). Added `confidence` column for AI/fallback distinction. Added `UNIQUE KEY` to prevent duplicate edges per request.
| NEW | `lib/lineage-validator.ts` | Zod validator + canonicalizer + fallback parser |
| NEW | `lib/rate-limiter.ts` | In-memory IP rate limiter |
| MOD | `lib/gemini.ts` | `parseSQLToLineage` → column-level + descriptions + virtual nodes |
| MOD | `app/api/lineage/parse/route.ts` | SQL limit + rate limit + timeout + error codes |
| NEW | `app/api/lineage/requests/route.ts` | GET (list) + POST (create) |
| NEW | `app/api/lineage/requests/[id]/route.ts` | GET (detail) + PATCH (assign/update) |
| NEW | `app/api/lineage/requests/[id]/submit/route.ts` | POST |
| NEW | `app/api/lineage/requests/[id]/accept/route.ts` | POST |
| NEW | `app/api/lineage/requests/[id]/reject/route.ts` | POST |
| NEW | `app/api/lineage/edges/route.ts` | GET + POST |
| NEW | `app/api/lineage/edges/[id]/route.ts` | PATCH + DELETE |
| NEW | `app/api/lineage/graph/route.ts` | GET (ReactFlow format) |

**Sprint 1 DoD:**
- [ ] API state machine transitions enforced with `INVALID_TRANSITION (409)` tests
- [ ] Zod schema validates all `LineageResult` outputs
- [ ] Fallback parser triggers on malformed AI output
- [ ] Rate limit returns 429 on 11th request within 1 minute
- [ ] Smoke test script passes full CRUD lifecycle

---

### Sprint 2 — AI Assist & Evidence & Governance (P1)

**Scope**: AI workflow, data evidence, Gate integration

#### Files

| Type | File | Change |
|------|------|--------|
| NEW | `components/lineage/LineageAIAssist.tsx` | Report name + SQL → AI → adopt/edit/discard |
| MOD | `lib/gemini.ts` | Add `generateEvidenceQuery(edge, conditions?)` |
| NEW | `app/api/lineage/edges/[id]/evidence/route.ts` | POST — SQL sampling |
| NEW | `lib/lineage-governance.ts` | Snapshot hash + Gate validation logic |
| MOD | Gate 1 flow | Read real lineage evidence, write hash to `gate_approve.md` |

**Sprint 2 DoD:**
- [ ] AI Assist returns structured edges with adopt/discard flow
- [ ] Evidence API returns schema-compliant `EvidenceResponse`
- [ ] Gate 1 validates against numeric thresholds (≥1 edge, freshness <24h)
- [ ] `gate_approve.md` contains real lineage hash evidence
- [ ] UI distinguishes AI vs fallback output with badge

---

### Sprint 3 — UX & Quality (P1)

**Scope**: Visual polish, page rewrite, test baselines

#### Functional Requirements (FR-29 Series)

**FR-29A: Custom Node Visualization**
- **Header**: MUST display `table_name` and type icon (Table/View/Report).
- **Body**: MUST list columns in scrollable container (max-height 300px).
- **Handles**: MUST distinct Input (Left) and Output (Right) handles per column.

**FR-29B: Node Interaction**
- **Hover**: Hover mechanism over a column MUST highlight all directly connected edges (upstream/downstream).
- **Drill-down**: Clicking node header MUST trigger `onNodeClick` event to open Asset Inventory Drawer.

**FR-29C: Impact Analysis API**
- **Endpoint**: `GET /api/lineage/analysis/impact`
- **Contract**:
  - **Input**:
    - `table` (string, required)
    - `column` (string, optional)
    - `direction` (enum: `UPSTREAM` | `DOWNSTREAM` | `BOTH`, default `BOTH`)
    - `depth` (int, default 3, max 10)
  - **Output**: Standard `LineageGraph` JSON (`nodes`, `edges`)
  - **Errors**:
    - `400 Bad Request`: Missing table or invalid depth (>10).
    - `404 Not Found`: Table not found.
    - `504 Gateway Timeout`: Traversal > 5s.

**FR-29D: Impact Analysis UI**
- **Entry**: Context menu on node -> "Analyze Impact".
- **View**: Dedicated tab or modal displaying the sub-graph returned by API.

#### Non-Functional Requirements (NFR-18 ~ 20)

**NFR-18: Recursion Safety Boundaries**
- **Depth Limit**: API MUST enforce hard limit of `depth=10`.
- **Cycle Detection**: Traversal algorithm MUST detect and break cycles to prevent infinite loops.
- **Timeout**: Query execution MUST timeout after 5 seconds.

**NFR-19: UX Responsiveness**
- **Render Latency**: Graph with < 50 nodes MUST render interaction (expand/collapse) in < 100ms.
- **API Latency**: Impact Analysis extraction for depth=3 MUST complete in < 500ms (p95).

**NFR-20: Verifiability**
- **API Tests**: MUST cover depth boundary (1 vs 10), cycle handling, and invalid inputs.
- **Mocking**: Frontend tests MUST mock API latencies to verify loading states.

#### Files

| Type | File | Change |
|------|------|--------|
| MOD | `components/LineageGraph.tsx` | Node types (TABLE/REPORT/VIEW), edge labels, dagre layout, status colors |
| MOD | `app/lineage/page.tsx` | Full rewrite: 3 tabs + role toggle |
| NEW | `components/lineage/LineageRequestList.tsx` | Request table + create form |
| NEW | `components/lineage/LineageRequestDetail.tsx` | Detail + edges + evidence + accept/reject |
| NEW | `components/lineage/LineageEdgeEditor.tsx` | Column-level edge form |
| NEW | `components/lineage/LineageEvidenceCard.tsx` | Sample data display |
| MOD | `components/Sidebar.tsx` | Label: `血緣維護` |
| MOD | `app/assets/[tableName]/page.tsx` | Where Used tab |

**Sprint 3 DoD:**
- [ ] 3-tab layout renders without errors
- [ ] Role toggle changes visible actions
- [ ] Where Used tab shows downstream edges
- [ ] All API contracts (FR-29C) verified by integration tests
- [ ] Recursion depth limit (NFR-18) enforced
- [ ] All fixture tests pass (success + failure cases)
- [ ] PR includes smoke test execution screenshot

---

## Test Plan (Gate 1 R2 — Gap #5)

### Success Fixtures

| # | SQL | Expected |
|---|-----|----------|
| 1 | `SELECT * FROM orders` | 1 node, 0 edges |
| 2 | `SELECT o.* FROM orders o JOIN customers c ON o.cid = c.id` | 2 nodes, 1 edge |
| 3 | `INSERT INTO summary SELECT ... FROM orders JOIN items` | 3 nodes, 2 edges, summary=target |
| 4 | `CREATE VIEW monthly_rev AS SELECT ... FROM orders` | 2 nodes (orders=TABLE, monthly_rev=VIEW), 1 edge |
| 5 | `WITH cte AS (SELECT ...) SELECT ... FROM cte JOIN ...` | CTE intermediate node |

### Failure Fixtures

| # | Input | Expected |
|---|-------|----------|
| 6 | Empty string `""` | 400 Bad Request |
| 7 | Non-SQL gibberish | Fallback parser → 0 meaningful edges, `fallback_used: true` |
| 8 | 15KB SQL string | 413 `SQL_TOO_LONG` |
| 9 | (mock) AI returns `"Sorry I can't parse this"` | Fallback triggered, `VALIDATION_FAILED` logged |
| 10 | (mock) AI returns JSON with duplicate node IDs | Canonicalizer de-dups, valid output |
| 11 | (mock) AI returns edge referencing non-existent node | Canonicalizer removes orphan edge |

### Gate 1 Failure Fixtures

| # | Scenario | Expected |
|---|----------|----------|
| 12 | 0 edges in DB | Gate 1 FAIL: "No valid edges" |
| 13 | Edge with empty `source_column` | Gate 1 FAIL: "Invalid edge" |
| 14 | Edge older than 24h | Gate 1 FAIL: "Stale lineage" |
| 15 | Tables not in `metadata_assets` | Gate 1 FAIL: "Unregistered tables" |

### CI Gate (must-pass)

```powershell
node scripts/test-lineage-parser.js   # fixtures 1-11
node scripts/test-lineage-api.js      # CRUD lifecycle + state machine
```

Both scripts must exit with code 0.

---

## Risk Register

### R1 — LLM Output Instability (High)

| Attribute | Detail |
|-----------|--------|
| **Owner** | Backend Lead |
| **Mitigation** | Zod validator + fallback parser + structured logging |
| **Trigger** | `VALIDATION_FAILED` rate > 10% / day |
| **Detection** | `validation_failed_count`, `fallback_used_rate` (logged per request) |
| **SLO** | Fallback rate < 20%; validation pass rate ≥ 80% |
| **Contingency** | Activate **fallback-only mode** (disable LLM calls), notify team via log alert |

### R2 — Cost / Latency Spike (Medium)

| Attribute | Detail |
|-----------|--------|
| **Owner** | Backend Lead / SRE |
| **Mitigation** | SQL 10KB limit + 10 req/min rate limit + 30s timeout |
| **Trigger** | p95 `/api/lineage/parse` > 8s **or** timeout rate > 2% |
| **Detection** | `tokens_per_request`, `p95_latency`, `timeout_count` |
| **SLO** | p95 < 8s; timeout rate < 2% |
| **Contingency** | Lower rate limit → 5 rpm; disable AI Assist batch entry; retain manual-only mode |

### R3 — Governance Disconnection (Medium)

| Attribute | Detail |
|-----------|--------|
| **Owner** | Data Governance Lead |
| **Mitigation** | Lineage snapshot hash → Gate 1 evidence chain |
| **Trigger** | Gate 1 fails with `NO_LINEAGE_EVIDENCE` **or** `gate1_fail_reason` includes lineage |
| **Detection** | `gate1_fail_reason_distribution` (logged in `gate_approve.md`) |
| **SLO** | 100% of `ACCEPTED` requests have lineage hash in Gate evidence |
| **Contingency** | Block `ACCEPTED` status from landing if Gate 1 lineage check fails |

### R4 — Prompt Regression (Medium)

| Attribute | Detail |
|-----------|--------|
| **Owner** | Backend Lead |
| **Mitigation** | 15 fixture tests (success + failure + Gate failure) as regression gate |
| **Trigger** | Fixture pass rate < 100% after prompt/model change |
| **Detection** | `fixture_pass_rate` (CI output) |
| **SLO** | Parser fixture pass = 100% |
| **Contingency** | Block deployment; revert prompt change; review failing fixtures |

### R5 — Multi-Instance Rate Limit Bypass (Low)

| Attribute | Detail |
|-----------|--------|
| **Owner** | SRE |
| **Mitigation** | Documented limitation; in-memory limiter is single-instance only |
| **Trigger** | Per-instance request distribution skew > 3x |
| **Detection** | `per_instance_request_count` imbalance |
| **SLO** | N/A (accepted risk for MVP) |
| **Contingency** | Phase 2: migrate to Redis-backed rate limiter |

🔴 **Design Phase Complete.** Initiating Audit... Please run: **`/gate-1`**
