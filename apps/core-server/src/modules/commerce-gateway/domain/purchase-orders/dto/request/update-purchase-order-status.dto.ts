import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class UpdatePurchaseOrderStatusDto {
  @ApiProperty({
    description:
      'Next status in the manual workflow: DRAFT, PENDING_APPROVAL or APPROVED → CANCELLED, SENT → CONFIRMED or CANCELLED, CONFIRMED → CANCELLED (until anything is received). Sending goes through send and its approval; delivery completion through complete-delivery.',
    enum: ['CONFIRMED', 'CANCELLED'],
  })
  @IsIn(['CONFIRMED', 'CANCELLED'])
  status: 'CONFIRMED' | 'CANCELLED';
}
