import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsUUID } from 'class-validator';

export const PRICE_CONTROLS = ['STANDARD', 'MOVING_AVERAGE'] as const;
export const VALUATION_RUN_METHODS = ['FIFO', 'LOWEST_VALUE'] as const;

export class UpdateValuationSettingsDto {
  @ApiProperty({
    description: 'The price control an item starts with when a site of the legal entity begins to carry it',
    enum: PRICE_CONTROLS,
    example: 'MOVING_AVERAGE',
  })
  @IsIn(PRICE_CONTROLS)
  defaultPriceControl: (typeof PRICE_CONTROLS)[number];

  @ApiProperty({ description: 'Whether the legal entity reports its stock first in, first out', example: false })
  @IsBoolean()
  reportsFifo: boolean;
}

export class CreateValuationRunDto {
  @ApiProperty({ description: 'The site of the legal entity whose stock on hand is valued' })
  @IsUUID('7')
  siteId: string;

  @ApiProperty({
    description:
      'FIFO values the stock from the latest receipts back; LOWEST_VALUE takes the lower of its book value and the price it was last received at',
    enum: VALUATION_RUN_METHODS,
    example: 'FIFO',
  })
  @IsIn(VALUATION_RUN_METHODS)
  method: (typeof VALUATION_RUN_METHODS)[number];
}
