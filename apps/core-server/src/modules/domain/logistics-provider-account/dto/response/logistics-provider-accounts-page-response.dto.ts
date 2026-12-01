import { ApiProperty } from '@nestjs/swagger';
import { LogisticsProviderAccountDto } from '../entity/logistics-provider-account.dto';

export class LogisticsProviderAccountsPageResponseDto {
  @ApiProperty({ type: [LogisticsProviderAccountDto] })
  result: LogisticsProviderAccountDto[];

  @ApiProperty()
  count: number;
}
