// Security Rule Verification Spec for SMART EARNING
// Verified against Firestore Security Rules (Eight Pillars)

export const DIRTY_DOZEN_EXPECTATIONS = [
  { id: 1, name: 'Self-Credit on Signup', path: 'users/attacker', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unpaired Balance Tampering', path: 'users/attacker', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow Field Escalation', path: 'users/attacker', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'PII Cross-User Read', path: 'users/victim', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Fake Task Reward', path: 'taskSubmissions/attacker_task1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Non-Deterministic Submission ID', path: 'taskSubmissions/arbitrary_id', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Short Ad Timer Bypass (<15s)', path: 'adClaims/attacker_ad1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Cross-User Commission Spoof', path: 'users/victim', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Over-Balance Withdrawal', path: 'withdrawals/w1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Double-Spend Parallel Withdrawal', path: 'withdrawals/w2', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Member Forging Standalone Transaction', path: 'transactions/tx1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Unverified Email Admin Spoof', path: 'tasks/t1', op: 'create', expected: 'PERMISSION_DENIED' },
] as const;
