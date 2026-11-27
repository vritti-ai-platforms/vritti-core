import { CreateSupplierEnrollmentDto } from '@domain/supplier-enrollments/dto/request/create-supplier-enrollment.dto';
import { EnrollmentPurchasingSettingsDto } from '@domain/supplier-enrollments/dto/request/enrollment-purchasing-settings.dto';
import { Type } from 'class-transformer';
import { IsUUID, ValidateNested } from 'class-validator';

export class LeCreateSupplierEnrollmentDto extends CreateSupplierEnrollmentDto {
  @IsUUID('7')
  siteId: string;

  @ValidateNested()
  @Type(() => EnrollmentPurchasingSettingsDto)
  purchasing: EnrollmentPurchasingSettingsDto;
}
