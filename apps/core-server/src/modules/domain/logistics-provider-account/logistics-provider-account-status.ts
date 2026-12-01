import type { LogisticsProviderAccount } from '@/db/schema';

export const LogisticsProviderAccountStatusValues = {
  // The stored credentials have not passed the provider's check
  CREDENTIALS_NOT_VERIFIED: 'CREDENTIALS_NOT_VERIFIED',
  // Ready to ship
  ACTIVE: 'ACTIVE',
} as const;
export type LogisticsProviderAccountStatus =
  (typeof LogisticsProviderAccountStatusValues)[keyof typeof LogisticsProviderAccountStatusValues];

type StatusFields = Pick<LogisticsProviderAccount, 'verifiedAt'>;

// Whether an account may ship. The webhook is not part of this: booking is an API call, and a shipment's progress can
// be re-read from the provider's tracking API when its webhook is late or not registered
export function logisticsProviderAccountStatus(row: StatusFields): LogisticsProviderAccountStatus {
  if (!row.verifiedAt) return LogisticsProviderAccountStatusValues.CREDENTIALS_NOT_VERIFIED;
  return LogisticsProviderAccountStatusValues.ACTIVE;
}
