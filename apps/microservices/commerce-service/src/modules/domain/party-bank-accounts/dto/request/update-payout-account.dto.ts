import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UpdatePayoutAccountDto {
  @IsUUID()
  id: string;

  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  gatewayAccountId?: string;
}
