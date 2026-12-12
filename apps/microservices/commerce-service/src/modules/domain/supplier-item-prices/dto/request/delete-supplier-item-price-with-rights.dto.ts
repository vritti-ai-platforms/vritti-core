import { IsBoolean, IsUUID } from 'class-validator';

export class DeleteSupplierItemPriceWithRightsDto {
  @IsUUID('7')
  id: string;

  // the caller may delete a price that has taken effect (Delete Prices in Force)
  @IsBoolean()
  inForce: boolean;
}
