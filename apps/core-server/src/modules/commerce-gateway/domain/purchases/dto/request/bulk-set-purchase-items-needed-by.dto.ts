import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsUUID, Matches, ValidateIf } from 'class-validator';

export const BULK_NEEDED_BY_LIMIT = 100;

export class BulkSetPurchaseItemsNeededByDto {
  @ApiProperty({ type: [String], description: 'The purchase items to set it on', maxItems: BULK_NEEDED_BY_LIMIT })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_NEEDED_BY_LIMIT)
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];

  @ApiProperty({
    type: String,
    description: 'Day the items are needed by (YYYY-MM-DD); null clears it',
    nullable: true,
    example: '2026-12-20',
  })
  @ValidateIf((_, value) => value !== null)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy: string | null;
}
