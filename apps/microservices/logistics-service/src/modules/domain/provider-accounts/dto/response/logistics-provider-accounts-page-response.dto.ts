import type { LogisticsProviderAccountDto } from '../entity/logistics-provider-account.dto';

export class LogisticsProviderAccountsPageResponseDto {
  result: LogisticsProviderAccountDto[];
  count: number;
}
