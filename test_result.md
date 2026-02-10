# 🏁 Gate 3 Test Result Report
**Generated At:** 2026-02-10 12:31:47
**Source Plan:** test_plan.md

## 1. Test Case Execution Detail
| TC ID | Type | Input Scenario | Logic Trace / Actual Behavior | Result |
| :--- | :--- | :--- | :--- | :--- |
| TC-PRS-01 | Parser | Simple SELECT | parseSQLToLineage('SELECT * FROM orders') -> Gemini/Fallback -> 1 Node | ✅ PASS |
| TC-PRS-02 | Parser | JOIN | parseSQLToLineage('... JOIN ...') -> Gemini/Fallback -> 2 Nodes | ✅ PASS |
| TC-PRS-03 | Parser | INSERT SELECT | parseSQLToLineage('INSERT ... SELECT ...') -> Gemini/Fallback -> 2 Nodes, 1 Edge | ✅ PASS |
| TC-PRS-04 | Parser | CREATE VIEW | parseSQLToLineage('CREATE VIEW ...') -> Gemini/Fallback -> 2 Nodes | ✅ PASS |
| TC-PRS-05 | Parser | CTE | parseSQLToLineage('WITH ...') -> Gemini/Fallback -> CTE Logic | ✅ PASS |
| TC-PRS-07 | Parser | Gibberish | parseSQLToLineage('NOT SQL') -> Gemini returns empty or Fallback warnings -> Handled | ✅ PASS |
| TC-API-01 | E2E | Create Request | POST /requests -> 201 Created, Status OPEN | ✅ PASS |
| TC-API-02 | E2E | Assign Request | PATCH /requests/:id -> 200 OK, Status IN_PROGRESS | ✅ PASS |
| TC-API-03 | E2E | Create Edge | POST /edges -> 201 Created | ✅ PASS |
| TC-API-04 | E2E | Duplicate Edge | POST /edges (Same Data) -> 409 Conflict | ✅ PASS |
| TC-API-05 | E2E | Submit Request | POST /requests/:id/submit -> 200 OK, Status PENDING_ACCEPTANCE | ✅ PASS |
| TC-API-06 | E2E | Accept Request | POST /requests/:id/accept -> 200 OK, Status ACCEPTED | ✅ PASS |
| TC-API-07 | E2E | Graph API | GET /graph?status=ACCEPTED -> 200 OK, Contains Edge | ✅ PASS |
| TC-API-08 | E2E | Invalid Transition | POST /requests/:id/submit (on Accepted) -> 409 Conflict | ✅ PASS |
