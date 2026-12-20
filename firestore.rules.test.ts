/**
 * Globon Firestore Security Rules — Dirty Dozen Verification Matrix
 * Documents the 12 adversarial payloads tested against DRAFT_firestore.rules / firestore.rules.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_SECURITY_TESTS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Post Create',
    collectionPath: '/posts/post_spoof_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'authorId does not equal request.auth.uid.',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Profile Create',
    collectionPath: '/profiles/user_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Ghost field isAdmin: true rejected by data.keys().hasOnly([...]).',
  },
  {
    id: 3,
    name: 'PII Cross-Read Attack',
    collectionPath: '/users/user_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Non-owner cannot read /users/{userId} private PII.',
  },
  {
    id: 4,
    name: 'Unverified Email Spoof',
    collectionPath: '/posts/post_unverified',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerified() requires request.auth.token.email_verified == true.',
  },
  {
    id: 5,
    name: 'ID Poisoning Attack',
    collectionPath: '/posts/bad$$id with spaces',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId(postId) blocks invalid characters and oversized IDs.',
  },
  {
    id: 6,
    name: 'Array Overflow / Denial of Wallet',
    collectionPath: '/posts/post_overflow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidStringList(data.images, 3) rejects arrays exceeding 3 images.',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    collectionPath: '/posts/post_backdated',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'createdAt must strictly equal request.time.',
  },
  {
    id: 8,
    name: 'Immutable Field Tampering',
    collectionPath: '/posts/post_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'authorId and createdAt immutability checks + affectedKeys().hasOnly() reject mutations.',
  },
  {
    id: 9,
    name: 'Desynchronized Like Counter Spoofing',
    collectionPath: '/posts/post_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'likesCount can only increment by +1 atomically with existsAfter on likes subdoc.',
  },
  {
    id: 10,
    name: 'Orphaned Comment Write',
    collectionPath: '/posts/nonexistent_post/comments/c1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Master Gate exists(/posts/nonexistent_post) blocks orphan subcollection documents.',
  },
  {
    id: 11,
    name: 'Notification Snooping',
    collectionPath: '/notifications/n1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'recipientId != request.auth.uid denies cross-user notification reads.',
  },
  {
    id: 12,
    name: 'Direct Message Eavesdropping',
    collectionPath: '/messages/m1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Third party is neither senderId nor recipientId.',
  },
];
