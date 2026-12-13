import { IsUUID } from 'class-validator';
import { CreatePartyLicenseDto } from './create-party-license.dto';

export class CreateCompanyLicenseDto extends CreatePartyLicenseDto {
  @IsUUID('7')
  companyId: string;
}
