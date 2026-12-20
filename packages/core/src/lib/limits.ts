export const LEDGER_LIMITS = {
  nameMaxLength: 80,
  maxCents: 999_999_999,
  maxOperations: 200,
  installments: { min: 2, max: 24 },
  day: { min: 1, max: 31 },
} as const;

export const OFFLINE_LIMITS = {
  queueMaxAgeDays: 30,
} as const;
