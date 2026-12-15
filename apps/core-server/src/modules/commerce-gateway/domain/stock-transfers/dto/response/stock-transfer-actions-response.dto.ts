import { ApiProperty } from '@nestjs/swagger';
import { type StockTransferAction, StockTransferActionValues } from '../../constants/stock-transfer.constants';

export class StockTransferBlockersResponseDto {
  @ApiProperty({ description: 'Why the site may not edit it, or null', type: String, nullable: true })
  edit: string | null;

  @ApiProperty({ description: 'Why the site may not request it, or null', type: String, nullable: true })
  request: string | null;

  @ApiProperty({ description: 'Why the site may not cancel it, or null', type: String, nullable: true })
  cancel: string | null;

  @ApiProperty({ description: 'Why the site may not delete it, or null', type: String, nullable: true })
  delete: string | null;

  @ApiProperty({ description: 'Why the site may not receive against it, or null', type: String, nullable: true })
  receive: string | null;

  @ApiProperty({ description: 'Why the site may not issue against it, or null', type: String, nullable: true })
  issue: string | null;
}

export class StockTransferActionsResponseDto {
  @ApiProperty({
    description:
      'What the site may do now: the receiving site edits, requests, cancels, deletes and receives; the supplying site issues',
    enum: Object.values(StockTransferActionValues),
    isArray: true,
  })
  availableActions: StockTransferAction[];

  @ApiProperty({ type: StockTransferBlockersResponseDto })
  blockers: StockTransferBlockersResponseDto;
}
