import { IsUUID } from 'class-validator';

export class DeleteSitePurchasingDataDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  supplierItemId: string;

  @IsUUID('7')
  purchasingOrganizationId: string;
}
