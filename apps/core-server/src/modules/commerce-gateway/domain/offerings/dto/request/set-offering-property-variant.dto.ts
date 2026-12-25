import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetOfferingPropertyVariantDto {
  @ApiProperty({ description: "Whether the offering's variants are made from this property" })
  @IsBoolean()
  isVariant: boolean;
}
