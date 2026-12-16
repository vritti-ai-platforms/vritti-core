import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { UpdateCompanyRegistrationDto } from './update-company-registration.dto';

export class UpdateLegalEntityRegistrationDto extends UpdateCompanyRegistrationDto {
  @IsUUID()
  legalEntityId: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  // Whether a site trades under the registration — sites live in core, which says so
  @IsBoolean()
  usedBySites: boolean;
}
