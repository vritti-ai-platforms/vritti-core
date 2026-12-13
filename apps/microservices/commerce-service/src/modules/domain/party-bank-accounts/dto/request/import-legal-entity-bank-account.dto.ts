import { IsUUID } from 'class-validator';
import { CreateLegalEntityBankAccountDto } from './create-legal-entity-bank-account.dto';

export class ImportLegalEntityBankAccountDto extends CreateLegalEntityBankAccountDto {
  @IsUUID()
  id: string;
}
