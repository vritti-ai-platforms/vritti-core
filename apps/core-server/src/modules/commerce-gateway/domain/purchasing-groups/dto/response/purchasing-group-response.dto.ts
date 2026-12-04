import { ApiProperty } from '@nestjs/swagger';

export class PurchasingGroupResponseDto {
  @ApiProperty({ description: 'Purchasing group ID' })
  id: string;

  @ApiProperty({ description: 'Unique code within the organization', example: 'pharma' })
  code: string;

  @ApiProperty({ description: 'Display name of the buyer desk', example: 'Pharma desk' })
  name: string;

  @ApiProperty({ description: 'Buyer contact e-mail', type: String, nullable: true })
  email: string | null;

  @ApiProperty({ description: 'Buyer contact phone', type: String, nullable: true })
  phone: string | null;

  @ApiProperty({
    description: "Whether it is the organization's default group, which items without a desk of their own take",
  })
  isDefault: boolean;

  @ApiProperty({ description: 'Whether site items, purchase items and purchase orders can take the purchasing group' })
  isActive: boolean;

  @ApiProperty({ description: 'Site items (item × site) bought through the group' })
  siteItemCount: number;

  @ApiProperty({ description: 'Purchase items assigned to the group' })
  purchaseItemCount: number;

  @ApiProperty({ description: 'Purchase orders of the group' })
  purchaseOrderCount: number;

  @ApiProperty({ description: 'Whether nothing uses the group yet; a used group can only be deactivated' })
  canDelete: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;
}
