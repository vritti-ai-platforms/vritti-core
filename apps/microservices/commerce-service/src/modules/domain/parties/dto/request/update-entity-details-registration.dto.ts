import { IsBoolean } from 'class-validator';
import { UpdateCompanyRegistrationDto } from './update-company-registration.dto';

export class UpdateEntityDetailsRegistrationDto extends UpdateCompanyRegistrationDto {
  // Whether a site trades under the registration — sites live in core, which says so
  @IsBoolean()
  usedBySites: boolean;
}
