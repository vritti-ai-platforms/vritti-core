import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { type StockTransferStatus, StockTransferStatusValues } from '../../constants/stock-transfer.constants';
import { StockTransferProgressResponseDto } from './stock-transfer-progress-response.dto';
import { StockTransferSiteResponseDto, StockTransferSupplierResponseDto } from './stock-transfer-site-response.dto';

export class StockTransferTableRowResponseDto {
  @ApiProperty({ description: 'Stock transfer ID' })
  id: string;

  @ApiProperty({ description: 'Transfer number', example: 'ST-202612-0001' })
  transferNumber: string;

  @ApiProperty({ enum: Object.values(StockTransferStatusValues) })
  status: StockTransferStatus;

  @ApiProperty({ type: StockTransferSupplierResponseDto, description: 'The internal supplier' })
  supplier: StockTransferSupplierResponseDto;

  @ApiProperty({ type: StockTransferSiteResponseDto, description: 'The site the stock comes from' })
  supplyingSite: StockTransferSiteResponseDto;

  @ApiProperty({ type: StockTransferSiteResponseDto, description: 'The site that raised the transfer and receives it' })
  receivingSite: StockTransferSiteResponseDto;

  @ApiProperty({ description: 'Number of items', example: 4 })
  itemCount: number;

  @ApiProperty({ description: 'When it was requested', type: String, nullable: true })
  requestedAt: string | null;

  @ApiProperty({ type: StockTransferProgressResponseDto })
  progress: StockTransferProgressResponseDto;

  @ApiProperty({ description: 'When it was raised' })
  createdAt: string;
}

export class StockTransferTableResponseDto extends TableResponseDto<StockTransferTableRowResponseDto> {
  @ApiProperty({ type: [StockTransferTableRowResponseDto] })
  declare result: StockTransferTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
