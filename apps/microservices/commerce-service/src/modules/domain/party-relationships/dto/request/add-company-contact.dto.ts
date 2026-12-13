import { IsUUID } from 'class-validator';
import { AddPartyContactDto } from './add-party-contact.dto';

export class AddCompanyContactDto extends AddPartyContactDto {
  @IsUUID('7')
  companyId: string;
}
