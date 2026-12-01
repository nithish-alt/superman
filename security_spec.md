# SURAKSHA Unified Auth & Emergency Broadcast – Security Specification (Phase 0)

## 1. Data Invariants
1. **Authentication & Verification Gate**: Every read and write requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Chairman Ownership & No Duplicate Claiming**: `/schools/{schoolCode}` can only be created once (`!exists(...)`) by a verified user setting `chairmanUid == request.auth.uid`, and can only be read by its Chairman or `APPROVED` members of that exact `schoolCode`.
3. **No Self-Approved Teachers or Role Escalation**: A Teacher creating `/schools/{schoolCode}/members/{uid}` MUST set `role == 'TEACHER'` and `status == 'PENDING'`. Only the school's verified `APPROVED` Chairman (`isVerifiedChairmanMember(schoolCode)`) can approve (`PENDING -> APPROVED`), reject, or revoke (`APPROVED -> REVOKED`) a Teacher.
4. **Approved-Only Institutional Access**: `PENDING`, `REJECTED`, and `REVOKED` members cannot read `/schools/{schoolCode}`, read/acknowledge `/alerts/{alertId}`, or create broadcasts.
5. **Cross-Institution Isolation**: Users in `schoolCode_A` cannot read, list, or mutate records in `schoolCode_B`.
6. **Immutable Broadcast Content**: Once created, `/schools/{schoolCode}/alerts/{alertId}` cannot be updated or deleted (`allow update: if false; allow delete: if false;`), with no hardcoded email admin override.
7. **PII Isolation**: Member email and mobile numbers live strictly in `/schools/{schoolCode}/members/{uid}/private/contact`, readable only by `uid` or `isVerifiedChairmanMember(schoolCode)`.
8. **Directory Non-Leakage**: `/schoolDirectory/{schoolCode}` stores only non-sensitive school name/city/state metadata for school code lookup (`allow list: if false;`), never `chairmanUid` or user PII.

## 2. Adversarial "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated Read**: Client with `auth == null` queries `/schools/MPS-DEL-1102/alerts` or `/schoolDirectory/MPS-DEL-1102`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` tries to create `/schools/NEW-SCH-1001` or `/schools/MPS-DEL-1102/members/{uid}`.
3. **Self-Approved Teacher Enrollment**: Teacher attempts `setDoc('/schools/MPS-DEL-1102/members/teacherUid', { role: 'TEACHER', status: 'APPROVED', ... })`.
4. **Teacher Self-Approval Update**: Pending Teacher attempts `updateDoc('/schools/MPS-DEL-1102/members/teacherUid', { status: 'APPROVED' })`.
5. **Teacher Role Escalation**: Teacher attempts `updateDoc('/schools/MPS-DEL-1102/members/teacherUid', { role: 'CHAIRMAN' })`.
6. **Duplicate School Hijack**: Attacker attempts `setDoc('/schools/MPS-DEL-1102', { chairmanUid: attackerUid, ... })` when school already exists.
7. **Cross-School Chairman Approval Spoof**: Chairman of `SCH-A` attempts to approve or read members/private contacts of `SCH-B`.
8. **Pending/Revoked Teacher Alert Access**: `PENDING` or `REVOKED` teacher attempts `getDoc('/schools/MPS-DEL-1102/alerts/ALT-1')` or `updateDoc` on receipt.
9. **Unauthorized Alert Mutation / Admin Bypass**: Any user (even with hardcoded email) attempts `updateDoc('/schools/MPS-DEL-1102/alerts/ALT-1', { message: 'tampered' })`.
10. **PII Scraping**: Approved Teacher A attempts `getDoc('/schools/MPS-DEL-1102/members/teacherB/private/contact')`.
11. **Shadow Field Injection / Type Poisoning**: Any user adds `isAdmin: true` or 1.5KB junk ID on `/users/{uid}`, `/schools/{schoolCode}`, or `/members/{uid}`.
12. **Blanket List Scraping**: Any user runs `getDocs('/users')`, `getDocs('/schoolDirectory')`, `getDocs('/schools')`, or `getDocs('/schools/MPS-DEL-1102/alerts')` without valid scoped filter.
