import { ApiProperty } from '@nestjs/swagger';
import { SourcingRuleResponseDto } from './sourcing-rule-response.dto';

export class ItemSourcingRuleTableRowResponseDto extends SourcingRuleResponseDto {
  @ApiProperty({ description: 'Name of the supplier' })
  supplierName: string;

  @ApiProperty({ description: "The supplier's code" })
  supplierCode: string;

  @ApiProperty({ type: [String], description: 'Symbols of the units the supplier sells the item in, oldest first' })
  unitSymbols: string[];
}
