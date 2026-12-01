import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class PurchaseItemCandidatesQueryDto {
  @ApiProperty({ description: 'Site of the purchasing organization whose carried items are offered to add' })
  @IsUUID('7')
  siteId: string;
}
