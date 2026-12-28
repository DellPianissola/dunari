export const LEDGER_LIMITS = {
  nameMaxLength: 80,
  maxCents: 999_999_999,
  maxOperations: 200,
  installments: { min: 2, max: 24 },
  day: { min: 1, max: 31 },
} as const;

export const PAYMENT_METHOD_LIMITS = {
  nameMaxLength: 40,
  closingDay: { min: 1, max: 31 },
} as const;

export const BULK_LIMITS = {
  maxRows: LEDGER_LIMITS.maxOperations,
} as const;

export const STATEMENT_LIMITS = {
  maxBytes: 2 * 1024 * 1024,
  maxInflatedBytes: 32 * 1024 * 1024,
  extensions: ['.xlsx', '.ofx', '.csv'],
} as const;

export const GOAL_LIMITS = {
  maxPercentBps: 10_000,
} as const;

export const OFFLINE_LIMITS = {
  queueMaxAgeDays: 30,
} as const;

export const INVITE_CODE = {
  length: 8,
  alphabet: '23456789ABCDEFGHJKLMNPQRSTUVWXYZ',
  validHours: 24,
} as const;

export const MEMBER_LIMITS = {
  maxActive: 10,
} as const;
