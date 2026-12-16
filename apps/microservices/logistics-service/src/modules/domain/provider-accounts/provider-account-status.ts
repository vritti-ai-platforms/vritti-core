import type { ProviderAccount } from '@/db/schema';

export const LogisticsProviderAccountStatusValues = {
  CREDENTIALS_NOT_VERIFIED: 'CREDENTIALS_NOT_VERIFIED',
  ACTIVE: 'ACTIVE',
} as const;
export type LogisticsProviderAccountStatus =
  (typeof LogisticsProviderAccountStatusValues)[keyof typeof LogisticsProviderAccountStatusValues];

type StatusFields = Pick<ProviderAccount, 'verifiedAt'>;

// Decides whether an account may ship; the webhook is no part of it, as tracking can be re-read from the provider
export function logisticsProviderAccountStatus(row: StatusFields): LogisticsProviderAccountStatus {
  if (!row.verifiedAt) return LogisticsProviderAccountStatusValues.CREDENTIALS_NOT_VERIFIED;
  return LogisticsProviderAccountStatusValues.ACTIVE;
}
