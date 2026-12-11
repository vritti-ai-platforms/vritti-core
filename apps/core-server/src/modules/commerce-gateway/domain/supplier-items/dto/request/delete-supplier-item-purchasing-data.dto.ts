import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { PurchasingDataTargetDto } from './purchasing-data-target.dto';

export class DeleteSupplierItemPurchasingDataDto {
  @ApiProperty({
    type: [PurchasingDataTargetDto],
    description: "The supplier's items whose purchasing data record is removed, each at one site or every site",
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PurchasingDataTargetDto)
  targets: PurchasingDataTargetDto[];
}
