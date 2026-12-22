import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PURCHASE_OWNERSHIPS, type PurchaseOwnership } from '../../constants/purchase.constants';

export class SitePurchasesTableQueryDto {
  @ApiPropertyOptional({
    description:
      "SITE lists the purchases the site owns, raised by it or handed to it (Site Purchases); CENTRAL the purchasing organizations' own purchases holding items for the site (Central Purchases); left out, both",
    enum: PURCHASE_OWNERSHIPS,
  })
  @IsOptional()
  @IsEnum(PURCHASE_OWNERSHIPS)
  ownership?: PurchaseOwnership;
}
