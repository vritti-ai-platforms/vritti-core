import { IsUUID } from 'class-validator';

export class UpdatePayoutChannelDto {
  @IsUUID()
  id: string;

  @IsUUID()
  bankAccountId: string;
}
