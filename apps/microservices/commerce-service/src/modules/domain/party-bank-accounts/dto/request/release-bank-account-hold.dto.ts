import { IsIn, IsUUID } from 'class-validator';
import { type PartyBankAccountHolderType, partyBankAccountHolderTypeEnum } from '@/db/schema';

export class ReleaseBankAccountHoldDto {
  @IsIn(partyBankAccountHolderTypeEnum.enumValues)
  holderType: PartyBankAccountHolderType;

  @IsUUID()
  holderId: string;
}
