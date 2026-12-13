import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { UpdateCompanyRegistrationDto } from './update-company-registration.dto';

export class UpdateLegalEntityRegistrationDto extends UpdateCompanyRegistrationDto {
  @IsOptional()
  @IsUUID()
  legalEntityId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
