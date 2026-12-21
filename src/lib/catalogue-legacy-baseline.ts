// Source-reviewed expectations only. No CLI/request/environment overrides.
// Counts verified after the exact-ID cleanup authorized in this conversation.
// The unrelated payment attempt and retained synthetic patient are outside this
// package-related graph and must not be deleted by catalogue provisioning.
export const LEGACY_BASELINE: {
  reference: string | null;
  counts: Record<'packageTests' | 'clinicLinks' | 'packageOrderItems' | 'orders' |
    'orderItems' | 'history' | 'paymentAttempts' | 'clinicVisits' | 'healthRecords', number | null>;
} = {
  reference: 'User-authorized local exact-ID cleanup, 2026-12-03; FiRxtBackups/catalogue-approved-1796283712905/cleanup-result.txt',
  counts: { packageTests: 4, clinicLinks: 2, packageOrderItems: 0,
    orders: 0, orderItems: 0, history: 0, paymentAttempts: 0,
    clinicVisits: 0, healthRecords: 0 },
};
