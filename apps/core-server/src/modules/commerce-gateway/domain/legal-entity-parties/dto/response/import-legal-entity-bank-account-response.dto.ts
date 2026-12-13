import { ApiProperty } from '@nestjs/swagger';
import { LegalEntityBankAccountResponseDto } from './legal-entity-bank-account-response.dto';

export const BankAccountImportOutcomeValues = {
  CREATED: 'CREATED',
  EXISTING: 'EXISTING',
} as const;
export type BankAccountImportOutcome =
  (typeof BankAccountImportOutcomeValues)[keyof typeof BankAccountImportOutcomeValues];

export class ImportLegalEntityBankAccountResponseDto {
  @ApiProperty({ enum: Object.values(BankAccountImportOutcomeValues) })
  outcome: BankAccountImportOutcome;

  @ApiProperty({ type: LegalEntityBankAccountResponseDto })
  account: LegalEntityBankAccountResponseDto;
}
