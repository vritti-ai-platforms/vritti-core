import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID, ValidateNested } from 'class-validator';
import { PurchasingDataTargetDto } from './purchasing-data-target.dto';

export class DeleteSupplierItemPurchasingDataDto {
  @IsUUID('7')
  supplierId: string;

  // The supplier items whose purchasing data record to remove, each at one site or every site
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PurchasingDataTargetDto)
  targets: PurchasingDataTargetDto[];
}
