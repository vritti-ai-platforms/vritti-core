import { IsBoolean } from 'class-validator';
import { UpdateSupplierItemPriceDto } from './update-supplier-item-price.dto';

export class UpdateSupplierItemPriceWithRightsDto extends UpdateSupplierItemPriceDto {
  // the caller may change a price that has taken effect beyond its end date (Edit Prices in Force)
  @IsBoolean()
  inForce: boolean;
}
