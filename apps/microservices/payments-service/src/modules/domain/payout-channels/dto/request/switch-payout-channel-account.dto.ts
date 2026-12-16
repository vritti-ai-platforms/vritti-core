import { IsBoolean, IsUUID } from 'class-validator';

export class SwitchPayoutChannelAccountDto {
  @IsUUID()
  id: string;

  @IsUUID()
  payoutAccountId: string;

  @IsBoolean()
  switchedOn: boolean;
}
