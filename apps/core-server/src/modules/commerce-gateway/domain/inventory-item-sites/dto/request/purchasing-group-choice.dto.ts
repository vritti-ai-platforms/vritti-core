import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';

export class PurchasingGroupChoiceDto {
  @ApiProperty({
    description: 'The active purchasing group that buys the item for the site; null clears it',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  purchasingGroupId: string | null;
}
