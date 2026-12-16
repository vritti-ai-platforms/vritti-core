import { IsUUID } from 'class-validator';

export class ChangePayoutChannelBankAccountDto {
  @IsUUID()
  id: string;

  @IsUUID()
  bankAccountId: string;

  @IsUUID()
  legalEntityId: string;
}
