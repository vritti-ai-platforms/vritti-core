import { Trim } from '@vritti/api-sdk/decorators';
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreatePayoutAccountDto {
  @IsUUID()
  legalEntityId: string;

  @IsUUID()
  bankAccountId: string;

  @IsUUID()
  paymentGatewayConfigId: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  gatewayAccountId: string;
}
