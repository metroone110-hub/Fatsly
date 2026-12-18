# Security Specification — FATSLY Firestore Rules

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be created, read, updated, or deleted by the authenticated user whose `request.auth.uid == userId` (with verified email for writes) or by a verified admin.
2. Self-assigned roles are forbidden: `role` on `UserProfile` MUST equal `'customer'` on create and cannot be escalated by the user on update.
3. `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. Every subcollection document (`addresses`, `favorites`, `cart`, `orders`) under `/users/{userId}` MUST have `ownerId == userId` and can only be read, listed, created, updated, or deleted by `userId` (or a verified admin).
5. Private likes (`favorites`) are strictly scoped to `/users/{userId}/favorites/{productId}`: NO other user can read, list, create, or delete another user's likes. `userEmail` must match `request.auth.token.email` when present.
6. No client may list `/users` globally (PII protection).
7. Cart item quantities are strictly bounded (`1 <= quantity <= 20`) and prices must be non-negative.
8. Order summaries have strict status enum validation (`en_attente`, `payee`, `expediee`, `livree`, `annulee`) and immutable `createdAt`, `orderId`, and `ownerId`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`
2. Unauthenticated write to `/users/u1/favorites/prod-1`
3. Authenticated user `u2` attempting `get` on `/users/u1` (PII leak)
4. Authenticated user `u2` attempting `list` on `/users/u1/favorites` (private likes leak)
5. User `u1` creating `/users/u1` with `role: "admin"` (privilege escalation)
6. User `u1` creating `/users/u1` with shadow field `isVip: true`
7. User `u1` creating `/users/u1/favorites/prod-1` with `ownerId: "u2"` (identity spoofing)
8. User `u1` creating `/users/u1/favorites/prod-1` with mismatched `userEmail: "other@gmail.com"`
9. User `u1` updating `/users/u1` to change `createdAt` or `uid`
10. User `u1` creating `/users/u1/cart/item-1` with `quantity: 999` or negative `priceFcfa: -500`
11. User `u1` creating `/users/u1/addresses/invalid$id` (path variable poisoning)
12. Unverified email admin spoof (`email: "metroone110@gmail.com"`, `email_verified: false`)
