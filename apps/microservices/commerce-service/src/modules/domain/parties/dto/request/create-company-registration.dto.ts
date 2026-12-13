import { IsUUID } from 'class-validator';
import { CreatePartyRegistrationDto } from './create-party-registration.dto';

export class CreateCompanyRegistrationDto extends CreatePartyRegistrationDto {
  @IsUUID('7')
  companyId: string;
}
