import { IsUUID } from 'class-validator';
import { EnrollmentPurchasingSettingsDto } from './enrollment-purchasing-settings.dto';

export class UpdateEnrollmentPurchasingDto extends EnrollmentPurchasingSettingsDto {
  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  siteId: string;
}
