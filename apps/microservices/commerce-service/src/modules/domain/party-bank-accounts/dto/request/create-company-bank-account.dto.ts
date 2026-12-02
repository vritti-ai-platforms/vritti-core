import { IsUUID } from 'class-validator';
import { CreatePartyBankAccountFieldsDto } from './create-party-bank-account-fields.dto';

export class CreateCompanyBankAccountDto extends CreatePartyBankAccountFieldsDto {
  @IsUUID('7')
  companyId: string;
}
