import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class FindPayoutAccountConflictsDto {
  @IsUUID()
  bankAccountId: string;

  @IsUUID()
  paymentGatewayConfigId: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  gatewayAccountId: string;

  @IsOptional()
  @IsUUID()
  excludeId?: string;
}
