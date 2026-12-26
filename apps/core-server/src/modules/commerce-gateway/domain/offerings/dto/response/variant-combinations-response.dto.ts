import { ApiProperty } from '@nestjs/swagger';

export class VariantCombinationResponseDto {
  @ApiProperty({ type: [String], description: "The ids of the offering's own rows for the values combined" })
  valueIds: string[];
  @ApiProperty({ description: 'Derived from the offering code plus one segment per variant option' }) code: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Value names in variant option order' }) labels: string;
  @ApiProperty({ description: 'True when a variant already carries this exact combination' }) exists: boolean;
}

export class VariantCombinationsResponseDto {
  @ApiProperty({ type: [VariantCombinationResponseDto] }) combinations: VariantCombinationResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() existingCount: number;
}
