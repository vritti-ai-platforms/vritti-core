import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SetCustomerBlockedDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isBlocked: boolean;

  // Why the customer is not sold to; given when blocking
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  blockReason?: string;
}
