import { ApiProperty } from '@nestjs/swagger';
import { PURCHASE_OWNER_SCOPES, type PurchaseOwnerScope } from '../../constants/purchase.constants';

export class PurchaseOwnerResponseDto {
  @ApiProperty({
    description:
      "Who owns the purchase: SITE for a site's own purchase (raised by the site or handed to it), PURCHASING_ORG for the purchasing organization's",
    enum: PURCHASE_OWNER_SCOPES,
  })
  scope: PurchaseOwnerScope;

  @ApiProperty({ description: 'ID of the site or purchasing organization' })
  id: string;

  @ApiProperty({ description: 'Its name', example: 'Ruwi Outlet' })
  name: string;

  @ApiProperty({ description: 'Its code', example: 'ruwi' })
  code: string;
}
