import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { SupplierPoEnrollmentFieldsDto } from './supplier-po-enrollment-fields.dto';

export class CreateSupplierPoEnrollmentDto extends SupplierPoEnrollmentFieldsDto {
  @ApiPropertyOptional({ description: 'Start blocked from purchasing in this purchasing organization', default: false })
  @IsOptional()
  @IsBoolean()
  purchasingBlocked?: boolean;

  @ApiPropertyOptional({ description: 'Start active in this purchasing organization', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
