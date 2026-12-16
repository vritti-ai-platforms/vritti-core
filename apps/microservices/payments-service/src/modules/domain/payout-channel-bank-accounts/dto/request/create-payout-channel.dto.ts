import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { type PaymentChannelType, PaymentChannelTypeValues } from '@/db/schema';

export class CreatePayoutChannelDto {
  @IsUUID()
  bankAccountId: string;

  @IsUUID()
  legalEntityId: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  appId?: string;

  @IsOptional()
  @IsEnum(PaymentChannelTypeValues)
  channel?: PaymentChannelType;
}
