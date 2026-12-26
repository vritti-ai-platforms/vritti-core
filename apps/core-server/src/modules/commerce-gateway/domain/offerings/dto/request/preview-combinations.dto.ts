import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsUUID, ValidateNested } from 'class-validator';

export class CombinationAxisDto {
  @ApiProperty({ description: 'Variant option (property) the values belong to' })
  @IsUUID('7')
  propertyId: string;

  @ApiProperty({
    type: [String],
    description: "The values picked for this option, each named by the id of the offering's own row for it",
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('7', { each: true })
  valueIds: string[];
}

export class PreviewCombinationsDto {
  @ApiProperty({ type: [CombinationAxisDto], description: 'One entry per variant option taking part in this batch' })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CombinationAxisDto)
  axes: CombinationAxisDto[];
}
