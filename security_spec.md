# Security Specification — Star Jan Seva Kendra

## 1. Data Invariants
1. **Public vs Private Separation (PII Isolation)**: Public visitors can only read active catalog records (`services`, `notices`, `faqs`), shop configuration (`settings/site`), and a non-PII status mirror (`tracking/{trackingCode}`) by exact unguessable code. Customer PII (`customerName`, `phone`, `message`, `adminNote`) resides exclusively in `inquiries/{inquiryId}`, which is strictly admin-only for `get`, `list`, `update`, and `delete`.
2. **Atomic Inquiry Creation**: Every public `inquiries/{inquiryId}` creation must atomically create its matching `tracking/{trackingCode}` document in the same Firestore batch with `status == 'pending'`, empty `publicNote`/`adminNote`, and server-enforced `request.time`.
3. **Zero Privilege Escalation**: Admin access requires a verified Google email (`request.auth.token.email_verified == true`) matching either the bootstrapped owner (`starcscsalepur@gmail.com`) or a UID document explicitly created by the primary admin in `admins/{uid}`. Clients can never self-assign admin privileges.
4. **Strict Schema Enforcement**: Every write validates required and allowed keys (`hasAll` and `hasOnly`), field types, numeric bounds, enum allowlists, regex patterns, and explicit `.size()` limits on all strings and lists.
5. **Immutable Audit Fields**: `createdAt`, `trackingCode`, and `inquiryId` cannot be altered after creation. `updatedAt` must always equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unverified Admin Spoof**: Token with `email: "starcscsalepur@gmail.com"` and `email_verified: false` attempts to write `settings/site`. Must return `PERMISSION_DENIED`.
2. **Shadow Field Injection on Inquiry**: Public `create` on `inquiries/req1` includes extra field `isAdmin: true`. Must return `PERMISSION_DENIED`.
3. **Status Forgery on Inquiry Create**: Public `create` on `inquiries/req1` sets `status: "completed"`. Must return `PERMISSION_DENIED`.
4. **Admin Note Forgery on Create**: Public `create` on `inquiries/req1` includes non-empty `adminNote: "VIP"`. Must return `PERMISSION_DENIED`.
5. **Orphaned Inquiry (No Batch Tracking)**: Public `create` on `inquiries/req1` without creating `/tracking/{trackingCode}` atomically. Must return `PERMISSION_DENIED`.
6. **Public PII List Scrape**: Unauthenticated or standard signed-in user attempts `list` on `inquiries`. Must return `PERMISSION_DENIED`.
7. **Public Tracking List Scrape**: Unauthenticated or standard signed-in user attempts `list` on `tracking`. Must return `PERMISSION_DENIED`.
8. **Invalid Phone Poisoning**: Public `create` on `inquiries/req1` sets `phone: "not-a-number"` or 500-char string. Must return `PERMISSION_DENIED`.
9. **Hidden Draft Exposure**: Unauthenticated visitor attempts `list` on `services` without `where('active', '==', true)`. Must return `PERMISSION_DENIED`.
10. **Service Negative Fee / Type Poisoning**: Admin attempts `update` on `services/svc1` with `fee: -50` or `fee: "free"`. Must return `PERMISSION_DENIED`.
11. **Self-Assigned Admin Escalation**: Regular signed-in user attempts `create` on `admins/{theirUid}`. Must return `PERMISSION_DENIED`.
12. **Timestamp Spoofing / Immutable Mutation**: Write attempts `createdAt: "2020-01-01"` or modifies `trackingCode` on update. Must return `PERMISSION_DENIED`.
