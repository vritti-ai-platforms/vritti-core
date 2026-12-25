import { ApiProperty } from '@nestjs/swagger';
import type { DeliveringSiteDetail } from '../../repositories/sales-organization-channel.repository';

export class DeliveringSiteDto {
  @ApiProperty({ example: 'uuid-here' })
  distributionChannelId: string;

  @ApiProperty({ example: 'Intercompany' })
  channelName: string;

  @ApiProperty({ example: 'uuid-here' })
  siteId: string;

  @ApiProperty({ example: 'Medchal Warehouse' })
  siteName: string;

  @ApiProperty({ example: 'mdl-wh' })
  siteCode: string;

  @ApiProperty({ example: 'uuid-here' })
  legalEntityId: string;

  @ApiProperty({ example: 'Sanjeevani Healthcare Pvt Ltd' })
  legalEntityName: string;

  // Creates a DTO from a site allowed to ship for one of a sales organization's channels
  static from(row: DeliveringSiteDetail): DeliveringSiteDto {
    const dto = new DeliveringSiteDto();
    dto.distributionChannelId = row.distributionChannelId;
    dto.channelName = row.channelName;
    dto.siteId = row.siteId;
    dto.siteName = row.siteName;
    dto.siteCode = row.siteCode;
    dto.legalEntityId = row.legalEntityId;
    dto.legalEntityName = row.legalEntityName;
    return dto;
  }
}
