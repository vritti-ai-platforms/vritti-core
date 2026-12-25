import { ApiProperty } from '@nestjs/swagger';
import { PriceSearchStepDto } from '../request/price-search-step.dto';

export class PriceSearchSequenceResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: [PriceSearchStepDto], description: 'The places to look, most specific first' })
  steps: PriceSearchStepDto[];
  @ApiProperty({ description: 'Price elements that use this sequence' }) elementCount: number;
  @ApiProperty({ description: 'False while price elements use it' }) canDelete: boolean;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
