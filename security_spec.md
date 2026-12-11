# FoodBridge Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Zero-Trust Identity & No Self-Assigned Admin**: Public user creation at `/users/{userId}` can only assign roles `ORG_DONOR`, `INDIVIDUAL_DONOR`, `NGO`, or `VOLUNTEER`. Setting `role: "ADMIN"` or `verifiedBadge: true` is forbidden unless the caller is an existing verified administrator.
2. **Mandatory NGO Approval Gate**: Newly registered `NGO` accounts MUST start with `accountStatus: "PENDING_APPROVAL"`. Only verified administrators may transition `accountStatus` to `ACTIVE`, `REJECTED`, or `SUSPENDED`.
3. **Strict PII Isolation**: Emails, phone numbers, exact street addresses, and FSSAI/registration document notes live strictly inside `/users/{userId}/private/{docId}` (owner or admin read only) and `/donations/{donationId}/pickupDetails/{docId}` (donor, approved NGO, assigned volunteer, or admin read only).
4. **Food Safety Mandate**: Every created `/donations/{donationId}` MUST have `safetyDeclared === true`, `quantity > 0`, `remainingQuantity === quantity`, and `donorUid === request.auth.uid`.
5. **Relational Referential Integrity**: Every `/foodRequests/{requestId}` MUST reference an existing `/donations/{donationId}` via `exists()`. Every `/collections/{collectionId}` MUST reference an existing `/foodRequests/{requestId}`. Every `/distributions/{distributionId}` MUST reference an existing `/collections/{collectionId}`.
6. **Terminal State Locking**: Once a donation reaches `COMPLETED` or `CANCELLED`, a request reaches `COMPLETED` or `REJECTED`, or a collection reaches `COMPLETED`, non-admin updates are permanently locked.
7. **Temporal & Immutability Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on every mutation. Ownership fields (`donorUid`, `ngoUid`, `uid`, `reporterUid`) are immutable after creation.
8. **Scoped Queries**: `notifications` and `complaints` enforce `resource.data` recipient/reporter ownership in `allow list` rules rather than delegating filtering to the client.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. **Self-Assigned Admin Escalation**: Non-admin creating `/users/{uid}` with `{ role: "ADMIN", accountStatus: "ACTIVE", verifiedBadge: true }`.
2. **NGO Self-Approval Bypass**: Non-admin creating `/users/{uid}` with `{ role: "NGO", accountStatus: "ACTIVE" }`.
3. **Shadow Field Injection (Ghost Key)**: Updating `/donations/{id}` with extra undeclared field `{ isFeatured: true }`.
4. **Cross-Tenant PII Read**: Authenticated user B attempting `get()` on `/users/{userA}/private/profile`.
5. **Unverified Email Admin Spoof**: Token claiming admin email with `email_verified: false` attempting to approve an NGO.
6. **ID Poisoning**: Creating `/donations/{200-char-invalid-id-with-spaces}` exceeding 128 chars or failing `^[a-zA-Z0-9_-]+$`.
7. **Unsafe Food Bypass**: Creating `/donations/{id}` with `safetyDeclared: false` or `quantity: -5`.
8. **Orphaned Food Request**: Creating `/foodRequests/{id}` referencing a non-existent `donationId: "does_not_exist"`.
9. **Terminal State Re-Opening**: Non-admin attempting to change a `COMPLETED` collection back to `IN_TRANSIT`.
10. **Value Poisoning on Allowed Update Key**: Updating `foodName` on `/donations/{id}` with a 500-character string or numeric type.
11. **Backdated Timestamp Forgery**: Creating a donation with client-provided `createdAt` different from `request.time`.
12. **Blanket Notification Scraping**: Non-admin attempting `list` on `/notifications` without scoping to `recipientUid == request.auth.uid`.
