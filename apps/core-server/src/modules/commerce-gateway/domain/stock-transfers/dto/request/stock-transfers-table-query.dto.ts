import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { type StockTransferView, StockTransferViewValues } from '../../constants/stock-transfer.constants';

export class StockTransfersTableQueryDto {
  @ApiProperty({
    description: 'INCOMING lists the transfers to the site; OUTGOING those it supplies, once requested',
    enum: Object.values(StockTransferViewValues),
  })
  @IsIn(Object.values(StockTransferViewValues))
  view: StockTransferView;
}
