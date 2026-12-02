import { ApiProperty } from '@nestjs/swagger';
import {
  PARTY_BANK_ACCOUNT_PAYMENT_FIELDS,
  type PartyBankAccountPaymentField,
} from '../../constants/party-bank-account.constants';
import { PartyBankAccountResponseDto } from './party-bank-account-response.dto';

export class PartyBankAccountRowResponseDto extends PartyBankAccountResponseDto {
  @ApiProperty({
    description:
      'Fields that cannot be cleared because a legal entity pays this account by a preferred method that needs them (UPI needs the UPI ID)',
    enum: PARTY_BANK_ACCOUNT_PAYMENT_FIELDS,
    isArray: true,
  })
  requiredForPayment: PartyBankAccountPaymentField[];
}
