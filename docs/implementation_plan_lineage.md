# Implementation Plan — Lineage Maintenance (Phase 1)

## Goal

Re-implement `/lineage` as a **demand-driven lineage maintenance system**:
**Business requests** → **IT implements (Manual / AI / Hybrid)** → **System generates data evidence (SQL sampling)** → **Business accepts with evidence**.

## Design Decisions (Confirmed)

| Decision | Choice |
|----------|--------|
| Data evidence | SQL sampling; use request conditions if provided |
| Edge granularity | Column-level |
| Cross-source | Phase 1: single source only |
| Reports in graph | Virtual node (`type: REPORT`, icon 📊) |
| Asset Detail | Add **Where Used** tab |
| Global graph filter | Checkbox ACCEPTED / DRAFT; same view for all |
| Rejection flow | IT decides |
| Request-to-edges | One-to-many |
| Notifications | MVP: none |
| Role management | UI dropdown toggle, no RBAC |

---

## Sprint Plan (Gate 1 Audit Integrated)

### Sprint 1 — Foundation & Reliability (P0)

> Parse reliability, API security, DB schema, core CRUD

---

#### Database

##### [NEW] [create-lineage-tables.sql](file:///d:/AI/NaviCore%20MVP/navicore-platform/scripts/create-lineage-tables.sql)

4 tables: `lineage_requests`, `lineage_edges`, `lineage_nodes` (virtual), `lineage_evidence`. See schema in previous plan version (unchanged).

---

#### Parse Reliability (Gate 1 Gap #1)

##### [MODIFY] [gemini.ts](file:///d:/AI/NaviCore%20MVP/navicore-platform/lib/gemini.ts)

1. **Schema Validator**: Add zod validation for `LineageResult` (nodes must have id/data/position, edges must have id/source/target, source/target must reference existing node ids)
2. **Canonicalizer**: De-dup node ids, fill default positions, verify edge source/target exist
3. **Fallback Parser**: If AI parse fails validation, use deterministic regex to extract `FROM`/`JOIN`/`INSERT INTO`/`CREATE VIEW` table names as minimal lineage
4. **Modify `parseSQLToLineage`**: Return column-level edges with descriptions + identify virtual nodes

##### [NEW] [lineage-validator.ts](file:///d:/AI/NaviCore%20MVP/navicore-platform/lib/lineage-validator.ts)

- `validateLineageResult(raw: unknown): LineageResult` — zod schema + canonicalization
- `fallbackSQLParse(sql: string): LineageResult` — regex/deterministic parser

---

#### API Security & Cost Control (Gate 1 Gap #2)

##### [MODIFY] [route.ts](file:///d:/AI/NaviCore%20MVP/navicore-platform/app/api/lineage/parse/route.ts)

- SQL length limit (max 10KB)
- Rate limit (IP-based, 10 req/min)
- Timeout (30s circuit breaker)
- Error code classification: `TIMEOUT`, `FORMAT_ERROR`, `MODEL_ERROR`, `VALIDATION_FAILED`
- Return structured edges for IT adopt/reject workflow

##### [NEW] [rate-limiter.ts](file:///d:/AI/NaviCore%20MVP/navicore-platform/lib/rate-limiter.ts)

- Simple in-memory IP rate limiter (reusable across APIs)

---

#### Core CRUD APIs

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET/POST` | `/api/lineage/requests` | List / Create requests |
| `GET/PATCH` | `/api/lineage/requests/[id]` | Detail / Assign-update |
| `POST` | `/api/lineage/requests/[id]/submit` | Submit for acceptance |
| `POST` | `/api/lineage/requests/[id]/accept` | Accept |
| `POST` | `/api/lineage/requests/[id]/reject` | Reject with reason |
| `POST` | `/api/lineage/edges` | Create edge |
| `PATCH` | `/api/lineage/edges/[id]` | Update edge |
| `DELETE` | `/api/lineage/edges/[id]` | Delete edge |
| `GET` | `/api/lineage/graph` | ReactFlow graph (checkbox filter) |

---

### Sprint 2 — AI Assist & Evidence & Governance (P1)

> AI-assisted workflow, data evidence, Gate integration

---

#### AI Assist Workflow

##### [NEW] [LineageAIAssist.tsx](file:///d:/AI/NaviCore%20MVP/navicore-platform/components/lineage/LineageAIAssist.tsx)

- Report name + SQL textarea → AI returns edges → IT adopt ✅ / edit ✏️ / discard ❌

##### [MODIFY] [gemini.ts](file:///d:/AI/NaviCore%20MVP/navicore-platform/lib/gemini.ts)

- New `generateEvidenceQuery(edge, conditions?)` — generates SQL to sample matching data

---

#### Data Evidence

##### [NEW] Evidence API

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/api/lineage/edges/[id]/evidence` | Generate SQL sampling evidence |

---

#### Governance Integration (Gate 1 Gap #3)

##### [NEW] [lineage-governance.ts](file:///d:/AI/NaviCore%20MVP/navicore-platform/lib/lineage-governance.ts)

- `getLineageSnapshot()` → returns current lineage state hash
- `validateLineageForGate()` → checks: ≥1 valid edge, tables exist in `metadata_assets`, freshness < N hours

##### [MODIFY] Gate 1 flow

- Gate 1 reads lineage artifact instead of mock pass
- Writes lineage hash to `gate_approve.md` evidence

---

### Sprint 3 — UX & Quality (P1)

> Visual polish, test baselines, Where Used

---

#### Visual Semantics (Gate 1 Gap #4)

##### [MODIFY] [LineageGraph.tsx](file:///d:/AI/NaviCore%20MVP/navicore-platform/components/LineageGraph.tsx)

- Different node styles: TABLE 🗄️ (blue), REPORT 📊 (purple), VIEW 👁️ (green)
- Edge labels: relation type + join key
- Status coloring: APPROVED=solid green, DRAFT=dashed gray
- Auto layout with dagre (left-to-right DAG)

---

#### Page & Components

##### [MODIFY] [page.tsx](file:///d:/AI/NaviCore%20MVP/navicore-platform/app/lineage/page.tsx) — Full rewrite

3 tabs: 需求管理 / 血緣實作 / 全域血緣圖 + role toggle

##### New Components

| Component | Purpose |
|-----------|---------|
| `LineageRequestList.tsx` | Request table + create form |
| `LineageRequestDetail.tsx` | Request detail + edges + evidence + accept/reject |
| `LineageEdgeEditor.tsx` | Column-level edge form |
| `LineageEvidenceCard.tsx` | Sample data display |

##### [MODIFY] [Sidebar.tsx](file:///d:/AI/NaviCore%20MVP/navicore-platform/components/Sidebar.tsx)

- `血緣關係圖` → `血緣維護`

##### [MODIFY] [page.tsx](file:///d:/AI/NaviCore%20MVP/navicore-platform/app/assets/[tableName]/page.tsx)

- Add **Where Used** tab

---

#### Test Baselines (Gate 1 Gap #5)

##### [NEW] [test-lineage-parser.js](file:///d:/AI/NaviCore%20MVP/navicore-platform/scripts/test-lineage-parser.js)

SQL fixtures with expected output:

| Fixture | Expected |
|---------|----------|
| Simple SELECT | 1 source node |
| Multi-JOIN | N source nodes, 1 target |
| CTE | Intermediate nodes |
| INSERT...SELECT | Source → target |
| CREATE VIEW | Sources → virtual VIEW node |

Validates: node count, edge count, core relationships exist (semantic, not coordinate).

##### [NEW] [test-lineage-api.js](file:///d:/AI/NaviCore%20MVP/navicore-platform/scripts/test-lineage-api.js)

Full lifecycle smoke test: create → assign → add edge → evidence → submit → accept → graph.

---

## Risk Register

| Risk | Mitigation |
|------|------------|
| LLM output instability → parse failure | Zod validator + deterministic fallback parser |
| Cost/latency spike | SQL 10KB limit + rate limit + 30s timeout |
| Governance flow disconnected | lineage snapshot → Gate 1 evidence chain |
| Prompt changes break output | Fixture tests + semantic snapshot assertions |

---

## Verification Plan

### Script Tests

```powershell
# 1. DB migration
node scripts/run-lineage-migration.js

# 2. Parser validator + fallback test
node scripts/test-lineage-parser.js

# 3. API lifecycle smoke test
node scripts/test-lineage-api.js
```

### Manual Browser Test

1. `http://localhost:3000/lineage`
2. **Business**: Create request
3. **IT**: Accept → add edge manually → AI Assist (paste SQL, adopt edges) → Generate evidence → Submit
4. **Business**: View evidence → Accept
5. **Global Graph**: Checkbox filter → verify DAG with virtual report node 📊
6. `/assets/orders` → **Where Used** tab

🔴 **Design Phase Complete.** Initiating Audit... Please run: **`/gate-1`**
