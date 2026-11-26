# Security Specification for Cadence Studio Firestore

## 1. Data Invariants
1. **Public Voice Schema Integrity**: Every document in `/public_voices/{voiceId}` must match `PublicVoice` with valid `baseVoice` (`Kore`, `Puck`, `Charon`, `Fenrir`, `Zephyr`), `gender` (`Female`, `Male`), `accentTone`, and bounded string lengths.
2. **No Shadow Fields**: Creates and updates reject any undocumented fields via `keys().hasOnly(...)`.
3. **Public Read Isolation**: Only documents with `isPublic == true` are listable/readable (`resource.data.isPublic == true`). No PII (emails, phone numbers) is stored in `public_voices`.
4. **Immutable Creator & Timestamp**: `createdAt` must equal `request.time` on creation and cannot be altered on update; `creatorUid` cannot be forged by signed-in users (`creatorUid == request.auth.uid`) and cannot be reassigned on update.
5. **Owner-Only Mutation/Deletion**: Only an authenticated, email-verified creator matching `existing().creatorUid` may update or delete a published voice; guest-created voices (`creatorUid == 'guest'`) are immutable once published to prevent unauthorized tampering or deletion.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection**: `{ ..., isAdmin: true }` on `create`.
2. **Missing Required Field**: `{ name: "Test", baseVoice: "Kore" }` missing `defaultStyle`/`createdAt`.
3. **Oversized String Poisoning**: `{ ..., defaultStyle: "a".repeat(500) }` exceeding 400-char limit.
4. **Invalid Base Voice Enum**: `{ ..., baseVoice: "InvalidVoice" }`.
5. **Forged Creator UID**: Signed-in user A sends `creatorUid: "user_B"`.
6. **Guest Impersonating Auth UID**: Unauthenticated client sends `creatorUid: "some_uid"` instead of `"guest"`.
7. **Forged Timestamp**: Client sends static timestamp `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Invalid Document ID**: Creating `/public_voices/bad$id!with*spaces` failing `isValidId`.
9. **Unauthorized Update**: User B attempts to `update` User A's `public_voices` doc.
10. **Unauthorized Delete**: Unauthenticated user or User B attempts to `delete` User A's or a `'guest'` voice.
11. **Immortal Field Mutation**: User A updates `creatorUid` or `createdAt` on their own voice.
12. **Private Read Scraping**: Attempting to list `public_voices` without `isPublic == true` filter or reading non-public doc.
