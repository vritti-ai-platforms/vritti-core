import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SourcingRulesAddPreviewResponseDto {
  @ApiProperty({ description: 'Sourcing rules the add would create' })
  newCount: number;

  @ApiProperty({ description: 'Suppliers that already have a rule for the item at the site and are left as they are' })
  existingCount: number;

  @ApiPropertyOptional({
    description: 'Supplier whose preferred rule a new preferred rule takes over; null when nothing is preferred yet',
    type: String,
    nullable: true,
  })
  replacedPreferredSupplierName: string | null;

  @ApiProperty({
    description: 'Picked suppliers not enrolled in a purchasing org serving the site, so not yet orderable from',
    type: [String],
  })
  notOrderableSupplierNames: string[];
}
