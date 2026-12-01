import { IsUUID } from 'class-validator';
import { PartyBankAccountFieldsDto } from './party-bank-account-fields.dto';

export class CreateCompanyBankAccountDto extends PartyBankAccountFieldsDto {
  @IsUUID('7')
  companyId: string;
}
