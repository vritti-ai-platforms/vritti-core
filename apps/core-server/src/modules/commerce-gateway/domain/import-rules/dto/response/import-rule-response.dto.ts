import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type ImportChargeKind,
  ImportChargeKindValues,
  type ImportTariffCalculation,
  ImportTariffCalculationValues,
} from '../../import-rule-values';

export class ImportChargeBaseResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}

export class ImportChargeResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'Country charging it' })
  countryCode: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: Object.values(ImportChargeKindValues) })
  kind: ImportChargeKind;

  @ApiProperty({ description: "Its place in the order the country's charges are worked out" })
  sequence: number;

  @ApiProperty({ description: 'Whether it is charged on the customs value' })
  onCustomsValue: boolean;

  @ApiProperty({ type: [ImportChargeBaseResponseDto], description: 'The charges it is charged on too' })
  baseCharges: ImportChargeBaseResponseDto[];

  @ApiProperty({ description: 'Whether goods no tariff of it covers are not known yet, instead of free of it' })
  appliesToAllGoods: boolean;

  @ApiProperty({ description: 'Whether it comes back, so it never enters the cost of the goods' })
  isRecoverable: boolean;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The least it comes to on one import', nullable: true })
  minimumAmount: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The most it comes to on one import', nullable: true })
  maximumAmount: CurrencyAmountDto | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ description: 'How many tariffs it has' })
  tariffCount: number;
}

export class ImportChargeTableResponseDto extends TableResponseDto<ImportChargeResponseDto> {
  @ApiProperty({ type: [ImportChargeResponseDto] })
  declare result: ImportChargeResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class ImportTariffResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  chargeId: string;

  @ApiProperty()
  chargeName: string;

  @ApiProperty({ description: 'Country of the charge' })
  countryCode: string;

  @ApiPropertyOptional({
    type: String,
    description: 'The digits the commodity codes it covers start with; every code when empty',
    nullable: true,
  })
  commodityCode: string | null;

  @ApiPropertyOptional({
    type: String,
    description: 'The country the goods are from; anywhere when empty',
    nullable: true,
  })
  originCountryCode: string | null;

  @ApiProperty({ enum: Object.values(ImportTariffCalculationValues) })
  calculation: ImportTariffCalculation;

  @ApiPropertyOptional({ type: Number, nullable: true })
  percent: number | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Amount for each one of the unit', nullable: true })
  amount: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  uomId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  uomSymbol: string | null;

  @ApiProperty({ description: 'First day it applies (ISO date)' })
  validFrom: string;

  @ApiPropertyOptional({ type: String, description: 'Last day it applies', nullable: true })
  validTo: string | null;
}

export class ImportTariffTableResponseDto extends TableResponseDto<ImportTariffResponseDto> {
  @ApiProperty({ type: [ImportTariffResponseDto] })
  declare result: ImportTariffResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class ImportValueRuleResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  countryCode: string;

  @ApiProperty()
  includesFreight: boolean;

  @ApiProperty()
  includesInsurance: boolean;

  @ApiPropertyOptional({
    type: Number,
    description: 'Percentage of the goods taken as freight that is not known',
    nullable: true,
  })
  assumedFreightPercent: number | null;

  @ApiPropertyOptional({
    type: Number,
    description: 'Percentage of the goods taken as insurance that is not known',
    nullable: true,
  })
  assumedInsurancePercent: number | null;
}

export class ImportValueRuleTableResponseDto extends TableResponseDto<ImportValueRuleResponseDto> {
  @ApiProperty({ type: [ImportValueRuleResponseDto] })
  declare result: ImportValueRuleResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
