import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { SupplierPurchasingOrgFieldsDto } from './supplier-purchasing-org-fields.dto';

export class CreateSupplierPurchasingOrgDto extends SupplierPurchasingOrgFieldsDto {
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
