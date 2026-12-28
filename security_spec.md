# Security Specification — AsturHome Firestore

## 1. Data Invariants
1. **Default-Deny Baseline**: Every path under `/databases/{database}/documents` is denied by default.
2. **Public Non-PII Catalog Read**: `/products/{productId}` contains strictly public commercial catalog information (no PII). Anyone may read products (`get` / `list`).
3. **Admin-Only Verified Writes**: Only authenticated Google users whose `email_verified == true` AND whose lowercased email is in `['mecanicadakar@gmail.com', 'asturhomepy@gmail.com']` may `create`, `update`, or `delete` documents in `/products/{productId}`.
4. **Schema & Size Integrity**: Every write passes `isValidProduct(incoming())` enforcing strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), bounded strings, valid hex color pattern, positive numeric prices, bounded `images` array (`1..8`), bounded `variants` array (`0..6`), and valid category enum.
5. **Path & Identity Integrity**: `productId` must match `^[a-zA-Z0-9_\-]+$` (`<= 80` chars) and equal `incoming().id`; `incoming().updatedBy` must equal `request.auth.uid`.
6. **Immutability & Server Timestamps**: `id` and `createdAt` are immutable on update. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.

## 2. "Dirty Dozen" Adversarial Payloads (must return PERMISSION_DENIED)
1. Unauthenticated `create` on `/products/test-1`.
2. Authenticated non-admin (`intruder@gmail.com`, `email_verified: true`) `create` on `/products/test-1`.
3. Spoofed admin email (`mecanicadakar@gmail.com`, `email_verified: false`) `update` on `/products/pvc-negro-veta-blanca`.
4. Admin `create` with invalid document ID containing spaces or > 80 characters.
5. Admin `create` with ghost/shadow field (`isAdmin: true` or `extraHack: "x"`).
6. Admin `create` with negative `publicPrice: -5000`.
7. Admin `create` with invalid `category: "inventada"`.
8. Admin `create` with oversized `name` (> 120 chars) or `shortDescription` (> 400 chars).
9. Admin `create` with spoofed `updatedBy: "other-uid"`.
10. Admin `create` with client-forged `createdAt` timestamp instead of `request.time`.
11. Admin `update` attempting to mutate immutable `createdAt` or `id`.
12. Admin `update` sending empty `images: []` or > 8 images (`images.size() == 9`).

## 3. Red Team Audit Checklist
- **Shadow Update Test**: Blocked by `data.keys().hasOnly(...)` on create and `incoming().diff(existing()).affectedKeys().hasOnly(...)` on update.
- **Email Spoofing Test**: Blocked by requiring `request.auth.token.email_verified == true`.
- **PII Blanket Test**: No PII is stored in `/products`. No user profiles collection exists.
- **Query Trust Test**: `/products` is a public retail catalog; list reads expose only public product attributes, never PII.
- **Value Poisoning Test**: `isValidProduct(incoming())` wraps both `create` and `update`.

## 4. Private Admin-Only Collections (`/clients`, `/purchases`)
1. **Strict PII Isolation**: Public visitors and signed-in non-admin users are strictly denied `get`, `list`, `create`, `update`, and `delete` on both `/clients/{clientId}` and `/purchases/{purchaseId}`. Only `isVerifiedAdmin()` (`email_verified == true` + allowlisted email) is permitted.
2. **Referential Integrity**: Creating a purchase requires `exists(/databases/$(database)/documents/clients/$(incoming().clientId))`.
3. **Immutable Audit Fields**: `id` and `createdAt` cannot change on update; `updatedBy` must equal `request.auth.uid`; `updatedAt == request.time`.
4. **Shadow/Poisoning Protection**: `isValidClient(incoming())` and `isValidPurchase(incoming())` enforce strict `hasAll` + `hasOnly` allowlists, bounded strings, numeric bounds, enum checks, and bounded `items` array (`1..30`) with `isValidPurchaseItem(data.items[0])`.
5. **Client Code Uniqueness**: Document ID in `/clients/{clientId}` is derived from the normalized client code (`^[a-zA-Z0-9_\-]+$`), preventing duplicate codes.

