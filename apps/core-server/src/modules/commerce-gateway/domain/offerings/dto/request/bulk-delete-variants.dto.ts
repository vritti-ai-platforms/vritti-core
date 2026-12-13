import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const BULK_DELETE_VARIANTS_LIMIT = 500;

export class BulkDeleteVariantsDto {
  @ApiProperty({
    type: [String],
    description:
      'The variants to remove; refused whole unless every one is still in this offering and no checkout still to become an order holds it',
    maxItems: BULK_DELETE_VARIANTS_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_DELETE_VARIANTS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  ids: string[];
}
