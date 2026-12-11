import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SourcingRuleResponseDto } from './sourcing-rule-response.dto';

export class SupplierSourcingRuleTableRowResponseDto extends SourcingRuleResponseDto {
  @ApiProperty({ description: 'Name of the inventory item' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Site name (gateway-enriched, not sortable)' })
  siteName: string;

  @ApiProperty({ description: 'Site code (gateway-enriched, not sortable)' })
  siteCode: string;

  @ApiPropertyOptional({
    description: 'Whether the item needs a sourcing rule at the site; null when the site does not carry the item',
    nullable: true,
    type: Boolean,
  })
  sourcingRulesRequired: boolean | null;

  @ApiProperty({ description: 'Whether every item needs a sourcing rule at the site' })
  siteSourcingRulesRequired: boolean;
}
