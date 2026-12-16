import { IsIn, IsOptional, IsUUID } from 'class-validator';

export const PAYOUT_CHANNEL_TYPES = ['APP', 'POS', 'B2B'] as const;
export type PayoutChannelType = (typeof PAYOUT_CHANNEL_TYPES)[number];

export class CreatePayoutChannelDto {
  @IsUUID()
  bankAccountId: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  appId?: string;

  @IsOptional()
  @IsIn(PAYOUT_CHANNEL_TYPES)
  channel?: PayoutChannelType;
}
