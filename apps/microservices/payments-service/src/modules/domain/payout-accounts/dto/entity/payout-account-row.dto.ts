import type { PaymentGatewayConfigKind } from '@/db/schema';
import type { PayoutAccountDetail } from '../../repositories/payout-accounts.repository';

export class PayoutAccountGatewayDto {
  id: string;
  kind: PaymentGatewayConfigKind;
  gatewayCode: string;
}

export class PayoutAccountRowDto {
  id: string;
  legalEntityId: string;
  paymentGatewayConfigId: string;
  bankAccountId: string;
  gatewayCode: string;
  gatewayAccountId: string;
  isMainAccount: boolean;
  gateway: PayoutAccountGatewayDto;
  payoutChannelCount: number;
  createdAt: string;
  updatedAt: string;

  // Creates a DTO from a payout account with its gateway and payout channel count
  static from(row: PayoutAccountDetail): PayoutAccountRowDto {
    const dto = new PayoutAccountRowDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.paymentGatewayConfigId = row.paymentGatewayConfigId;
    dto.bankAccountId = row.bankAccountId;
    dto.gatewayCode = row.gatewayCode;
    dto.gatewayAccountId = row.gatewayAccountId;
    dto.isMainAccount = row.isMainAccount;
    dto.gateway = { ...row.gateway };
    dto.payoutChannelCount = row.payoutChannelCount;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
