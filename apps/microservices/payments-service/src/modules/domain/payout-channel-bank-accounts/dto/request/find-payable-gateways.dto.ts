import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type PaymentChannelType, PaymentChannelTypeValues } from '@/db/schema';

export class PayoutChannelPaymentContextDto {
  @IsUUID()
  legalEntityId: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  appId?: string;

  @IsEnum(PaymentChannelTypeValues)
  channel: PaymentChannelType;
}

export class FindPayableGatewaysDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => PayoutChannelPaymentContextDto)
  contexts: PayoutChannelPaymentContextDto[];
}
