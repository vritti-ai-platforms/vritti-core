import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdatePurchasingOrgSupplierSettingsDto {
  @ApiPropertyOptional({
    description:
      "Whether posting the purchasing organization's quotations may add items to the organization's suppliers",
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  quotationsAddSupplierItems?: boolean;

  @ApiPropertyOptional({
    description:
      "Whether the purchasing organization's sent purchase orders may add items to the organization's suppliers (with a site's Update supplier items from orders on)",
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  purchaseOrdersAddSupplierItems?: boolean;

  @ApiPropertyOptional({
    description:
      "Whether the purchasing organization's quotation lines may record new MRPs on the organization's items, or only pick existing ones",
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  quotationsAddMrps?: boolean;

  @ApiPropertyOptional({
    description:
      "Whether the purchasing organization's purchase order lines may record new MRPs on the organization's items, or only pick existing ones",
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  purchaseOrdersAddMrps?: boolean;
}
