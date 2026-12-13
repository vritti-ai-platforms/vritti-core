import { ApiProperty } from '@nestjs/swagger';
import { BankAccountResponseDto } from './bank-account-response.dto';

export class BankAccountsPageResponseDto {
  @ApiProperty({ type: [BankAccountResponseDto] })
  result: BankAccountResponseDto[];

  @ApiProperty()
  count: number;
}
