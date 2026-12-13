import { Trim } from '@vritti/api-sdk/decorators';
import { Equals, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { PartyBankAccountHolderTypeValues } from '@/db/schema';

class BankAccountHoldTargetDto {
  @IsUUID()
  holderId: string;

  @IsUUID()
  bankAccountId: string;

  @IsUUID()
  legalEntityId: string;
}

export class PlacePayoutAccountHoldDto extends BankAccountHoldTargetDto {
  @Equals(PartyBankAccountHolderTypeValues.PAYOUT_ACCOUNT)
  holderType: typeof PartyBankAccountHolderTypeValues.PAYOUT_ACCOUNT;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  gatewayCode: string;
}

export class PlacePayoutChannelHoldDto extends BankAccountHoldTargetDto {
  @Equals(PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL)
  holderType: typeof PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL;
}

export type PlaceBankAccountHoldDto = PlacePayoutAccountHoldDto | PlacePayoutChannelHoldDto;

export const PLACE_BANK_ACCOUNT_HOLD_DTOS = {
  [PartyBankAccountHolderTypeValues.PAYOUT_ACCOUNT]: PlacePayoutAccountHoldDto,
  [PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL]: PlacePayoutChannelHoldDto,
} as const;
