import type { PayoutAccountRowDto } from '../entity/payout-account-row.dto';

export class PayoutAccountsPageResponseDto {
  result: PayoutAccountRowDto[];
  count: number;
}
