import {
  type BankAccountImportOutcome,
  BankAccountImportOutcomeValues,
} from '@commerce/legal-entity-parties/dto/response/import-legal-entity-bank-account-response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class MovedBankAccountDto {
  @ApiProperty() bankAccountId: string;
  @ApiProperty() legalEntityId: string;

  @ApiProperty({ enum: Object.values(BankAccountImportOutcomeValues), example: 'CREATED' })
  outcome: BankAccountImportOutcome;

  @ApiProperty({ description: "Commerce's account number equals core's, ignoring spaces and case" })
  numberMatches: boolean;

  @ApiProperty({ description: "Commerce's bank code equals core's IFSC, ignoring spaces and case" })
  ifscMatches: boolean;

  @ApiProperty({ description: 'Payout accounts paying into the bank account' })
  payoutAccounts: number;

  @ApiProperty({ description: 'Payout channels paying into the bank account' })
  payoutChannels: number;

  @ApiProperty({ description: 'Every payout reference resolves in commerce to an active account of its legal entity' })
  payoutsResolve: boolean;

  @ApiProperty({ description: 'Payout holds placed on the account in commerce' })
  holdsPlaced: number;

  @ApiProperty({ description: 'Number, IFSC and payout references all check out' })
  verified: boolean;
}

export class MoveBankAccountsResponseDto {
  @ApiProperty({ type: [MovedBankAccountDto] })
  bankAccounts: MovedBankAccountDto[];

  @ApiProperty() total: number;
  @ApiProperty({ description: 'Accounts copied into commerce by this run' }) created: number;
  @ApiProperty({ description: 'Accounts already in commerce' }) existing: number;
  @ApiProperty({ description: 'Accounts that checked out' }) verified: number;
}
