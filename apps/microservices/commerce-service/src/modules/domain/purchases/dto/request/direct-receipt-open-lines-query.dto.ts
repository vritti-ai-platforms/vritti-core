import { IsUUID } from 'class-validator';

export class DirectReceiptOpenLinesQueryDto {
  @IsUUID('7')
  supplierId: string;

  // The purchasing org whose purchases' allocations the receipt takes
  @IsUUID('7')
  purchasingOrganizationId: string;
}
