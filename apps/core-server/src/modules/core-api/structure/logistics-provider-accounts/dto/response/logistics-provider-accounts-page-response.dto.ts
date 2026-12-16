import { ApiProperty } from '@nestjs/swagger';
import { LogisticsProviderAccountResponseDto } from './logistics-provider-account-response.dto';

export class LogisticsProviderAccountsPageResponseDto {
  @ApiProperty({ type: [LogisticsProviderAccountResponseDto] })
  result: LogisticsProviderAccountResponseDto[];

  @ApiProperty()
  count: number;
}
