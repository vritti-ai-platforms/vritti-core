import { ApiProperty } from '@nestjs/swagger';
import { LegalEntityBankAccountResponseDto } from './legal-entity-bank-account-response.dto';

export class LegalEntityBankAccountsPageResponseDto {
  @ApiProperty({ type: [LegalEntityBankAccountResponseDto] })
  result: LegalEntityBankAccountResponseDto[];

  @ApiProperty()
  count: number;
}
