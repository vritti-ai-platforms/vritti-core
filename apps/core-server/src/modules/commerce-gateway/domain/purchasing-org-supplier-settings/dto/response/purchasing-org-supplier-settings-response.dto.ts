import { ApiProperty } from '@nestjs/swagger';

export class PurchasingOrgSupplierSettingsResponseDto {
  @ApiProperty({ description: 'Purchasing organization ID' })
  purchasingOrganizationId: string;

  @ApiProperty({
    description: "Whether posting its quotations may add items to the organization's suppliers; true when unset",
  })
  quotationsAddSupplierItems: boolean;

  @ApiProperty({
    description: "Whether its sent purchase orders may add items to the organization's suppliers; true when unset",
  })
  purchaseOrdersAddSupplierItems: boolean;

  @ApiProperty({
    description:
      "Whether its quotation lines may record new MRPs on the organization's items, or only pick existing ones; true when unset",
  })
  quotationsAddMrps: boolean;

  @ApiProperty({
    description:
      "Whether its purchase order lines may record new MRPs on the organization's items, or only pick existing ones; true when unset",
  })
  purchaseOrdersAddMrps: boolean;
}

export class PurchasingOrgSupplierSettingsRowResponseDto extends PurchasingOrgSupplierSettingsResponseDto {
  @ApiProperty({ description: 'Purchasing organization name', example: 'PVS Central Purchasing' })
  purchasingOrganizationName: string;

  @ApiProperty({ description: 'Purchasing organization code', example: 'pvs-central' })
  purchasingOrganizationCode: string;

  @ApiProperty({ description: 'Whether the purchasing organization is active' })
  isActive: boolean;
}
