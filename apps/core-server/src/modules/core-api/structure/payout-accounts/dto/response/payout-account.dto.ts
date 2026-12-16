import { ApiProperty } from '@nestjs/swagger';
import { PaymentGatewayConfigKindValues } from '@/modules/payments-gateway/payment-enums';

export class PayoutAccountGatewayDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ enum: Object.values(PaymentGatewayConfigKindValues), example: 'PLATFORM' })
  kind: 'PLATFORM' | 'ORG';

  @ApiProperty({ example: 'razorpay' })
  gatewayCode: string;
}

export class PayoutAccountBankDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'HDFC Bank' })
  bankName: string;

  @ApiProperty({ description: 'Last four digits of the account number', example: '1234' })
  accountNumberLast4: string;
}

export class PayoutAccountDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  legalEntityId: string;

  @ApiProperty({ type: PayoutAccountGatewayDto })
  paymentGatewayConfig: PayoutAccountGatewayDto;

  @ApiProperty({ type: PayoutAccountBankDto })
  bankAccount: PayoutAccountBankDto;

  @ApiProperty({ description: "The receiving account's id at the gateway", example: 'acc_Hx81aBcDeF' })
  gatewayAccountId: string;

  @ApiProperty({
    description:
      "True when gatewayAccountId is the gateway's own main account, so the share stays there; false when it is a linked account the share is transferred to",
    example: false,
  })
  isMainAccount: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: string;
}
