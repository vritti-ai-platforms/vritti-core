import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';

export class PurchasingDataTargetDto {
  @ApiProperty({ description: "One of the supplier's items" })
  @IsUUID('7')
  supplierItemId: string;

  @ApiProperty({
    description: "One of the purchasing organization's sites; null for every site",
    nullable: true,
    type: String,
  })
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  siteId: string | null;
}
