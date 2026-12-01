import { IsUUID } from 'class-validator';
import { PartyBankAccountFieldsDto } from './party-bank-account-fields.dto';

export class CreatePersonBankAccountDto extends PartyBankAccountFieldsDto {
  @IsUUID('7')
  personId: string;
}
