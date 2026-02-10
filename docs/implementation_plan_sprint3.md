# Sprint 3 — UX Polish & Impact Analysis (Rev 2)

Addressing Gate 0 FAIL feedback. Formalizing requirements FR-29A~D and NFR-18~20.

## Functional Requirements (FR-29)

### Custom Lineage Node (FR-29A, FR-29B)
#### [NEW] [LineageNode.tsx](file:///d:/AI/NaviCore%20MVP/navicore-platform/components/lineage/LineageNode.tsx)
- **Visuals**: Header with Icon/Type, Body with Scrollable Columns.
- **Interaction**:
  - `onNodeClick` → Open Metadata Drawer.
  - Hover Column → Highlight connected edges (up/down).
- **Performance (NFR-19)**: Render < 100ms for 50 nodes.

### Impact Analysis API (FR-29C, NFR-18)
#### [NEW] [route.ts](file:///d:/AI/NaviCore%20MVP/navicore-platform/app/api/lineage/analysis/impact/route.ts)
- **Endpoint**: `GET /api/lineage/analysis/impact`
- **Contract**:
  - `table`: string (Required)
  - `column`: string (Optional)
  - `direction`: `UPSTREAM` | `DOWNSTREAM` | `BOTH` (Default: BOTH)
  - `depth`: integer (Default: 3, Max: 10)
- **Safety**:
  - **Depth Limit**: Throw 400 if depth > 10.
  - **Cycle Detection**: Break cycles, mark edge as `cycle: true`.
  - **Timeout**: 5000ms hard timeout (504 Gateway Timeout).

### Impact Analysis UI (FR-29D)
#### [NEW] [LineageImpactTab.tsx](file:///d:/AI/NaviCore%20MVP/navicore-platform/components/lineage/LineageImpactTab.tsx)
- **Entry**: "Analyze Impact" context menu.
- **Error Handling**:
  - 422: Show "Invalid Input" toast.
  - 504: Show "Analysis Timed Out" (Suggest reducing depth).

## Verification Plan

### Automated Tests (NFR-20)

**Impact Analysis API Test** — `scripts/test-lineage-impact.ts`:
- **TC-IMP-01**: Depth Limit Enforcement (Request depth=11 → 400).
- **TC-IMP-02**: Cycle Detection (A->B->A → Graph returned without infinite loop).
- **TC-IMP-03**: Timeout simulation (Mock delay > 5s → 504).
- **TC-IMP-04**: Valid Upstream/Downstream traversal.

### Manual Verification
1. **UX Latency**: Measure render time of 50-node graph (Goal < 100ms).
2. **Integration**: Trigger 504 error, verify UI shows friendly error message.
3. **Metadata Link**: Verify clicking node header opens correct asset drawer.
