import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const SourcingRuleKindValues = {
  PREFERRED: 'PREFERRED',
  ALLOWED: 'ALLOWED',
  BLOCKED: 'BLOCKED',
} as const;
export type SourcingRuleKind = (typeof SourcingRuleKindValues)[keyof typeof SourcingRuleKindValues];

// What a rule says: the supplier may (allowed — it then has a place in the item's order) or must not be bought from
export const SourcingRuleValues = {
  ALLOWED: 'ALLOWED',
  BLOCKED: 'BLOCKED',
} as const;
export type SourcingRule = (typeof SourcingRuleValues)[keyof typeof SourcingRuleValues];

export const SourcingRuleValidityValues = {
  IN_FORCE: 'IN_FORCE',
  SCHEDULED: 'SCHEDULED',
  ENDED: 'ENDED',
} as const;
export type SourcingRuleValidity = (typeof SourcingRuleValidityValues)[keyof typeof SourcingRuleValidityValues];

export class SourcingRuleResponseDto {
  @ApiProperty({ description: 'Sourcing rule ID' })
  id: string;

  @ApiProperty({ description: "Legal entity of the rule's site" })
  legalEntityId: string;

  @ApiProperty({ description: 'Site the rule is for' })
  siteId: string;

  @ApiProperty({ description: 'Inventory item the rule is for' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Supplier the site may, should or must not buy the item from' })
  supplierId: string;

  @ApiProperty({
    description: 'What the rule lets the site do: buy the item from the supplier first, buy it, or never buy it',
    enum: Object.values(SourcingRuleKindValues),
  })
  rule: SourcingRuleKind;

  @ApiProperty({
    description: 'Where the rule stands against its validity on the day the table reads',
    enum: Object.values(SourcingRuleValidityValues),
  })
  validity: SourcingRuleValidity;

  @ApiPropertyOptional({ description: 'First day the rule is valid (ISO date)', type: String, nullable: true })
  validFrom: string | null;

  @ApiPropertyOptional({ description: 'Last day the rule is valid (ISO date)', type: String, nullable: true })
  validTo: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of the last change' })
  updatedAt: string;
}
