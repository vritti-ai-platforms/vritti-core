import { IsUUID } from 'class-validator';
import { CreatePartyBankAccountFieldsDto } from './create-party-bank-account-fields.dto';

export class CreateLegalEntityBankAccountDto extends CreatePartyBankAccountFieldsDto {
  @IsUUID()
  legalEntityId: string;
}
