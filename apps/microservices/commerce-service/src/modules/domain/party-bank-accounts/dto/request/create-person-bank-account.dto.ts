import { IsUUID } from 'class-validator';
import { CreatePartyBankAccountFieldsDto } from './create-party-bank-account-fields.dto';

export class CreatePersonBankAccountDto extends CreatePartyBankAccountFieldsDto {
  @IsUUID('7')
  personId: string;
}
