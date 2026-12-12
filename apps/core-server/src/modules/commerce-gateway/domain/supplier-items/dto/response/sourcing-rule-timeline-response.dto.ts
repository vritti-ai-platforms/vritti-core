import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { type SourcingRule, SourcingRuleValues } from './sourcing-rule-response.dto';

export class SourcingRuleSegmentResponseDto {
  @ApiProperty({ description: 'The rule this piece belongs to' })
  ruleId: string;

  @ApiProperty({ enum: Object.values(SourcingRuleValues) })
  rule: SourcingRule;

  @ApiPropertyOptional({
    description: 'First day of the piece (ISO date); null = no start',
    type: String,
    nullable: true,
  })
  from: string | null;

  @ApiPropertyOptional({ description: 'Last day of the piece (ISO date); null = no end', type: String, nullable: true })
  to: string | null;

  @ApiPropertyOptional({
    description: "The supplier's place in the item's order over the piece (1 = preferred); null on a blocked rule",
    type: Number,
    nullable: true,
  })
  position: number | null;

  @ApiPropertyOptional({ description: "The rule's own first day; null = no start", type: String, nullable: true })
  ruleFrom: string | null;

  @ApiPropertyOptional({ description: "The rule's own last day; null = no end", type: String, nullable: true })
  ruleTo: string | null;
}

export class SourcingRuleTimelineRowResponseDto {
  @ApiProperty({ description: "Unique per row: one supplier's rules for one item at the site" })
  key: string;

  @ApiProperty()
  supplierId: string;

  @ApiProperty()
  supplierName: string;

  @ApiProperty()
  supplierCode: string;

  @ApiProperty()
  inventoryItemId: string;

  @ApiProperty()
  inventoryItemName: string;

  @ApiProperty({ type: [String], description: 'Symbols of the units the supplier sells the item in, oldest first' })
  unitSymbols: string[];

  @ApiProperty({ description: 'A purchasing org serving the site can buy from the supplier' })
  orderable: boolean;

  @ApiPropertyOptional({
    description: "The supplier's rule on the table's as-of day; null when none is set then",
    enum: Object.values(SourcingRuleValues),
    nullable: true,
  })
  ruleOnAsOf: SourcingRule | null;

  @ApiPropertyOptional({ description: 'Its place in the order on the as-of day', type: Number, nullable: true })
  positionOnAsOf: number | null;

  @ApiPropertyOptional({
    description: "Whether the site requires a sourcing rule for the item; null where it doesn't carry the item",
    type: Boolean,
    nullable: true,
  })
  sourcingRulesRequired: boolean | null;

  @ApiProperty({ description: 'The site requires sourcing rules for every item' })
  siteSourcingRulesRequired: boolean;

  @ApiProperty({ type: [SourcingRuleSegmentResponseDto], description: 'Its rules, cut where its place changes' })
  segments: SourcingRuleSegmentResponseDto[];
}

export class SourcingRuleTimelineTableResponseDto extends TableResponseDto<SourcingRuleTimelineRowResponseDto> {
  @ApiProperty({ type: [SourcingRuleTimelineRowResponseDto] })
  declare result: SourcingRuleTimelineRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class SourcingRuleChangeResponseDto {
  @ApiProperty()
  supplierId: string;

  @ApiProperty()
  supplierName: string;

  @ApiProperty({ type: [SourcingRuleSegmentResponseDto] })
  before: SourcingRuleSegmentResponseDto[];

  @ApiProperty({ type: [SourcingRuleSegmentResponseDto] })
  after: SourcingRuleSegmentResponseDto[];
}

export class SourcingRulesChangePreviewResponseDto {
  @ApiProperty({
    type: [SourcingRuleChangeResponseDto],
    description: 'Every supplier whose rules or place in the order the change alters, before and after',
  })
  changes: SourcingRuleChangeResponseDto[];

  @ApiProperty({ type: [String], description: 'Allowed suppliers no purchasing org serving the site can buy from yet' })
  notOrderableSupplierNames: string[];
}

export class SourcingRuleMoveDefaultsResponseDto {
  @ApiPropertyOptional({
    description: 'The day the dragged order last changed; null when it has held from the start',
    type: String,
    nullable: true,
  })
  from: string | null;

  @ApiPropertyOptional({
    description: 'The day before the dragged order next changes; null when it never does',
    type: String,
    nullable: true,
  })
  until: string | null;
}
