# Security Specification — FATSLY Firestore Rules

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be created, read, updated, or deleted by the authenticated user whose `request.auth.uid == userId` (with verified email) or by a verified admin.
2. Self-assigned roles are forbidden: `role` on `UserProfile` MUST equal `'customer'` on create and cannot be escalated by the user on update.
3. `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. A `UserAddress` document at `/users/{userId}/addresses/{addressId}` MUST have `ownerId == request.auth.uid` and can only be read, listed, created, updated, or deleted when the parent user document exists or `userId == request.auth.uid`.
5. No client may list `/users` globally (PII protection).

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`
2. Unauthenticated write to `/users/u1`
3. Authenticated user `u2` attempting `get` on `/users/u1` (PII leak)
4. Authenticated user attempting `list` on `/users`
5. User `u1` creating `/users/u1` with `role: "admin"` (privilege escalation)
6. User `u1` creating `/users/u1` with shadow field `isVip: true`
7. User `u1` creating `/users/u1` with `uid: "u2"` (identity spoofing)
8. User `u1` updating `/users/u1` to change `createdAt` or `uid`
9. User `u1` creating `/users/u1` with 2000-char `fullName` (resource poisoning)
10. User `u1` creating `/users/u1/addresses/invalid$id` (path variable poisoning)
11. User `u2` listing `/users/u1/addresses`
12. Unverified email admin spoof (`email: "metroone110@gmail.com"`, `email_verified: false`)
