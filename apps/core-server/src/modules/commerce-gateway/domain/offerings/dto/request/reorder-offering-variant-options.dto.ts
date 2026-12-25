import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class ReorderOfferingVariantOptionsDto {
  @ApiProperty({
    description:
      'Every variant option of the offering exactly once, in the order new variant codes take their segments',
    type: [String],
    format: 'uuid',
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('7', { each: true })
  propertyIds: string[];
}
