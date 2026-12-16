import type { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import type { PayoutAccountRowDto } from '@/common/clients/payments.types';

export class PayoutBankDto {
  id: string;
  bankName: string;
  accountNumberLast4: string;

  // Shapes a bank account for a payout, leaving out all but the last four digits of its number
  static from(bank: Pick<LegalEntityBankAccountDto, 'id' | 'bankName' | 'accountNumber'>): PayoutBankDto {
    const dto = new PayoutBankDto();
    dto.id = bank.id;
    dto.bankName = bank.bankName;
    dto.accountNumberLast4 = bank.accountNumber.slice(-4);
    return dto;
  }
}

export class PayoutAccountDto {
  id: string;
  legalEntityId: string;
  paymentGatewayConfig: { id: string; kind: 'PLATFORM' | 'ORG'; gatewayCode: string };
  bankAccount: PayoutBankDto;
  gatewayAccountId: string;
  isMainAccount: boolean;
  createdAt: string;
  updatedAt: string;

  // Shapes a payout account as payments keeps it with the bank account it pays into
  static from(row: PayoutAccountRowDto, bank: LegalEntityBankAccountDto): PayoutAccountDto {
    const dto = new PayoutAccountDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.paymentGatewayConfig = { ...row.gateway };
    dto.bankAccount = PayoutBankDto.from(bank);
    dto.gatewayAccountId = row.gatewayAccountId;
    dto.isMainAccount = row.isMainAccount;
    dto.createdAt = row.createdAt;
    dto.updatedAt = row.updatedAt;
    return dto;
  }
}
