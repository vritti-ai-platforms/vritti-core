import { IsUUID } from 'class-validator';
import { PartyBankAccountFieldsDto } from './party-bank-account-fields.dto';

// A legal entity account's new details; an account of another legal entity reads as missing
export class UpdateLegalEntityBankAccountDto extends PartyBankAccountFieldsDto {
  @IsUUID()
  id: string;

  @IsUUID()
  legalEntityId: string;
}
