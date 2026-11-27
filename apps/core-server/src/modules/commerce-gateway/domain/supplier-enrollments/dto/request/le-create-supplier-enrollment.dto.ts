import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { CreateSupplierEnrollmentDto } from './create-supplier-enrollment.dto';
import { EnrollmentPurchasingSettingsDto } from './enrollment-purchasing-settings.dto';

export class LeCreateSupplierEnrollmentDto extends CreateSupplierEnrollmentDto {
  @ApiProperty({
    type: EnrollmentPurchasingSettingsDto,
    description: 'How purchases from the supplier run at the site: its purchase type, approval, receipt and tolerances',
  })
  @ValidateNested()
  @Type(() => EnrollmentPurchasingSettingsDto)
  purchasing: EnrollmentPurchasingSettingsDto;
}
