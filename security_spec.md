# Globon Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` holds private email metadata and is strictly restricted to `request.auth.uid == userId`. No `list` queries are permitted on `/users`.
2. **Public Profile Ownership**: `/profiles/{userId}` holds only non-PII profile fields. Only the verified owner can create or edit their profile, and `uid` and `createdAt` are immutable.
3. **Post Integrity & Atomic Counters**: `/posts/{postId}` requires `authorId == request.auth.uid`, `visibility == 'public'`, `likesCount == 0`, `commentsCount == 0`, and `createdAt == request.time` on creation. Non-authors may ONLY mutate `likesCount` (+1/-1 atomically synced with `/posts/{postId}/likes/{uid}` via `existsAfter`) or `commentsCount` (+1).
4. **Master Gate on Subcollections**: `/posts/{postId}/likes/{likeUserId}` and `/posts/{postId}/comments/{commentId}` verify the parent post exists (`exists(/databases/$(database)/documents/posts/$(postId))`).
5. **Bounded Arrays**: `posts.images` is bounded to `size() <= 3`, `posts.mentions` to `size() <= 10`, with element type validation when non-empty.
6. **Recipient-Scoped Private Collections**: `/notifications/{notificationId}` is only readable by `recipientId == request.auth.uid`; `/messages/{messageId}` is only readable by `senderId == request.auth.uid || recipientId == request.auth.uid`.
7. **Verified Auth & Temporal Integrity**: All writes require `request.auth != null && request.auth.token.email_verified == true` and server-verified timestamps (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Post Create**: Authenticated user `u1` creates `/posts/p1` with `{ authorId: "u2", ... }` -> MUST DENY.
2. **Shadow Field Injection on Profile Create**: User `u1` creates `/profiles/u1` with extra field `isAdmin: true` -> MUST DENY (`hasOnly` rejection).
3. **PII Cross-Read Attack**: Authenticated user `u2` calls `get(/users/u1)` -> MUST DENY.
4. **Unverified Email Spoof**: User with `email_verified: false` attempts to create a post -> MUST DENY.
5. **ID Poisoning Attack**: User creates `/posts/invalid id with spaces and $$$` or 200-char doc ID -> MUST DENY (`isValidId`).
6. **Array Overflow / Denial of Wallet**: User creates post with 15 images (`images.size() > 3`) or 1000-char content -> MUST DENY.
7. **Timestamp Forgery**: User creates post with backdated client `createdAt` (`!= request.time`) -> MUST DENY.
8. **Immutable Field Tampering**: Author updates post trying to change `authorId` or `createdAt` -> MUST DENY.
9. **Desynchronized Like Counter Spoofing**: User updates `/posts/p1` setting `likesCount: 999999` without a matching atomic like doc -> MUST DENY.
10. **Orphaned Comment Write**: User creates `/posts/nonexistent_post/comments/c1` -> MUST DENY (Master Gate `exists()`).
11. **Notification Snooping**: User `u2` attempts `get` or `list` on `/notifications` belonging to `u1` -> MUST DENY.
12. **Direct Message Eavesdropping**: User `u3` attempts `get` or `list` on `/messages/m1` between `u1` and `u2` -> MUST DENY.
