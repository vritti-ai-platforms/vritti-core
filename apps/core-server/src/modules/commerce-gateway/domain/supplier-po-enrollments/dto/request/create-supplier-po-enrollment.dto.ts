import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { SupplierPoEnrollmentFieldsDto } from './supplier-po-enrollment-fields.dto';

export class CreateSupplierPoEnrollmentDto extends SupplierPoEnrollmentFieldsDto {
  @ApiProperty({ description: "The organization's supplier to extend to the purchasing organization" })
  @IsUUID('7')
  supplierId: string;

  @ApiPropertyOptional({ description: 'Start blocked from purchasing in this purchasing organization', default: false })
  @IsOptional()
  @IsBoolean()
  purchasingBlocked?: boolean;

  @ApiPropertyOptional({ description: 'Start active in this purchasing organization', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
