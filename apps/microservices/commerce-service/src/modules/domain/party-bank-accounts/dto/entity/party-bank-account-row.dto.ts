import type { PartyBankAccount } from '@/db/schema';
import { PartyBankAccountDto } from './party-bank-account.dto';

export class PartyBankAccountRowDto extends PartyBankAccountDto {
  requiredForPayment: (keyof PartyBankAccount)[];

  // Adds to an account the fields its legal entities' preferred payment methods need kept
  static withRequiredForPayment(
    account: PartyBankAccountDto,
    requiredForPayment: (keyof PartyBankAccount)[],
  ): PartyBankAccountRowDto {
    return Object.assign(new PartyBankAccountRowDto(), account, { requiredForPayment });
  }
}
