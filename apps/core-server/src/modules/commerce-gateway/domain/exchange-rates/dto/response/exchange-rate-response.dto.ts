import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';

export class ExchangeRateTypeResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ description: 'Whether one entry for a pair of currencies serves both directions' })
  twoWay: boolean;

  @ApiPropertyOptional({ description: 'Currency every rate of the type is entered against', nullable: true })
  referenceCurrencyCode: string | null;

  @ApiProperty({ description: 'How many rates the type has' })
  rateCount: number;

  @ApiProperty({ description: 'Whether purchase documents convert at it' })
  usedByPurchasing: boolean;

  @ApiProperty({ description: 'Whether sales documents convert at it' })
  usedBySales: boolean;

  @ApiProperty({ description: 'Whether invoices convert at it' })
  usedByInvoices: boolean;

  @ApiProperty({ description: 'Whether import duty is worked out at it' })
  usedByCustoms: boolean;
}

export class ExchangeRateResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  rateTypeId: string;

  @ApiProperty()
  rateTypeName: string;

  @ApiProperty({ example: 'USD' })
  fromCurrencyCode: string;

  @ApiProperty({ example: 'INR' })
  toCurrencyCode: string;

  @ApiProperty({ description: 'Whole units of the currency converted from', example: 100 })
  fromUnits: number;

  @ApiProperty({ description: 'Whole units of the currency converted into that they are worth', example: 8325 })
  toUnits: number;

  @ApiProperty({ description: 'First day the rate applies (ISO date)' })
  validFrom: string;

  @ApiProperty({ description: 'Whether it is the rate of its type and pair that applies today' })
  isInForce: boolean;
}

export class ExchangeRateSettingsResponseDto {
  @ApiProperty()
  purchasingRateTypeId: string;

  @ApiProperty()
  salesRateTypeId: string;

  @ApiProperty()
  invoiceRateTypeId: string;

  @ApiProperty()
  customsRateTypeId: string;
}

export class ExchangeRateTableResponseDto extends TableResponseDto<ExchangeRateResponseDto> {
  @ApiProperty({ type: [ExchangeRateResponseDto] })
  declare result: ExchangeRateResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class ExchangeRateTypeTableResponseDto extends TableResponseDto<ExchangeRateTypeResponseDto> {
  @ApiProperty({ type: [ExchangeRateTypeResponseDto] })
  declare result: ExchangeRateTypeResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
