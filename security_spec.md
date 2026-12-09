# SMART EARNING — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Locked Self-Crediting**: A member cannot create a user document with `balance > 0`, `totalEarned > 0`, `totalWithdrawn > 0`, or `completedTasksCount > 0`. On update, `balance` and `totalEarned` can increase ONLY by the exact `reward` of a brand-new active `tasks/{taskId}` or `ads/{adId}` document claimed atomically in the same batch (`getAfter` + `!exists` before batch).
2. **PII Isolation**: User documents (`email`, `phone`, `preferredNumber`) are strictly readable only by the owning user (`request.auth.uid == userId`) or a verified Admin.
3. **One Reward Per Task/Ad**: Task completions (`taskSubmissions`) and ad claims (`adClaims`) use deterministic document IDs (`{uid}_{taskId}` and `{uid}_{adId}`). Existing documents cannot be overwritten or recreated by members.
4. **Server-Verified Reward Amount**: On creation of `taskSubmissions` or `adClaims`, `reward` MUST equal the authoritative `reward` field set by Admin on the referenced active `tasks/{taskId}` or `ads/{adId}` document.
5. **Ad Viewing Gate**: `adClaims` enforce `watchedSeconds >= 15`.
6. **Atomic Withdrawal Guard**: Creating a `withdrawals` document requires `amount >= settings/platform.minWithdraw`, `amount <= users/{uid}.balance`, `users/{uid}.hasActiveWithdrawal == false`, and an atomic update setting `users/{uid}.hasActiveWithdrawal = true` in the same batch (`getAfter`).
7. **Deterministic Transactions & Verified Commission**: Members can only create deterministic `tx_task_*`, `tx_ad_*`, and `tx_ref_*` credit transactions atomically paired with a brand-new `taskSubmission` or `adClaim`, capped at the platform's `referralCommissionPercent` for their verified `referredByUid`. Only Admins can create `withdrawal_paid` records or update withdrawal statuses (`Pending` -> `Processing` -> `Paid` / `Rejected`).
8. **Query Enforcement**: Every `allow list` on private collections (`taskSubmissions`, `adClaims`, `withdrawals`, `transactions`, `supportTickets`) enforces `resource.data.userId == request.auth.uid || isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Credit on Signup**: Creating `/users/attacker` with `balance: 5000` -> `PERMISSION_DENIED`.
2. **Unpaired Balance Tampering**: Updating `/users/attacker` with `{ balance: 99999 }` without a matching new `taskSubmissions`/`adClaims` doc -> `PERMISSION_DENIED`.
3. **Role / Ghost Field Escalation**: Creating or updating `/users/attacker` with `{ isAdmin: true }` or `{ role: "admin" }` -> `PERMISSION_DENIED`.
4. **PII Cross-User Read**: Member A reading or listing `/users/memberB` -> `PERMISSION_DENIED`.
5. **Fake Task Reward**: Creating `/taskSubmissions/attacker_task1` with `reward: 10000` when task reward is `25` -> `PERMISSION_DENIED`.
6. **Duplicate / Arbitrary Submission ID**: Creating `/taskSubmissions/custom_id_999` instead of `${uid}_${taskId}` -> `PERMISSION_DENIED`.
7. **Short Ad Timer Bypass**: Creating `/adClaims/attacker_ad1` with `watchedSeconds: 5` (< 15s) -> `PERMISSION_DENIED`.
8. **Cross-User Commission Spoof**: Updating an unlinked user's balance via `lastCommissionRef` -> `PERMISSION_DENIED`.
9. **Over-Balance Withdrawal**: Creating `/withdrawals/w1` with `amount: 5000` when `balance == 100` -> `PERMISSION_DENIED`.
10. **Double-Spend Parallel Withdrawal**: Creating `/withdrawals/w2` without atomically locking `hasActiveWithdrawal` via `getAfter` -> `PERMISSION_DENIED`.
11. **Member Forging Standalone Transaction**: Creating `/transactions/tx1` without a paired new `taskSubmission`/`adClaim` -> `PERMISSION_DENIED`.
12. **Unverified Email Admin Spoof**: Accessing admin routes with matching email but `email_verified: false` -> `PERMISSION_DENIED`.
