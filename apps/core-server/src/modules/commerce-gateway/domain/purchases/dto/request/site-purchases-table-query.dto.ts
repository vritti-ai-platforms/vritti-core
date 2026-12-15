import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { SITE_PURCHASE_VIEWS, type SitePurchaseView } from '../../constants/purchase.constants';

export class SitePurchasesTableQueryDto {
  @ApiProperty({
    description:
      "RAISED_HERE lists the purchases the site raised; FOR_THIS_SITE the purchasing organizations' own purchases holding items for the site",
    enum: SITE_PURCHASE_VIEWS,
  })
  @IsEnum(SITE_PURCHASE_VIEWS)
  view: SitePurchaseView;
}
