import { ApiProperty } from '@nestjs/swagger';

export class ReceiptBlockersResponseDto {
  @ApiProperty({
    type: [String],
    description:
      'What the import the delivery arrives on still needs before a goods receipt of it can be posted; empty when nothing does or it is on none',
    example: ['Pump has no commodity code'],
  })
  blockers: string[];
}
