import { IsBoolean } from 'class-validator';
import { SiteItemRefDto } from './site-item-ref.dto';

export class SetSupplierItemsRequiredDto extends SiteItemRefDto {
  @IsBoolean()
  required: boolean;
}
