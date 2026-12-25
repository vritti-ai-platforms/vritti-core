import { ApiProperty } from '@nestjs/swagger';
import type { SalesOrganizationChannelDetail } from '../../repositories/sales-organization-channel.repository';

export class SalesOrganizationChannelDto {
  @ApiProperty({ example: 'uuid-here' })
  distributionChannelId: string;

  @ApiProperty({ example: 'Intercompany' })
  channelName: string;

  @ApiProperty({ example: 'intercompany' })
  channelCode: string;

  // Creates a DTO from a sales organization's channel row
  static from(row: SalesOrganizationChannelDetail): SalesOrganizationChannelDto {
    const dto = new SalesOrganizationChannelDto();
    dto.distributionChannelId = row.distributionChannelId;
    dto.channelName = row.channelName;
    dto.channelCode = row.channelCode;
    return dto;
  }
}
