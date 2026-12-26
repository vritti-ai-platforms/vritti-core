import { ApiProperty } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CUSTOMER_TAX_LIABILITIES } from '../request/customer.dto';

export class CustomerCreateResponseDto {
  @ApiProperty() id: string;
}

export class CustomerResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() salesOrganizationId: string;
  @ApiProperty() distributionChannelId: string;
  @ApiProperty({ description: 'The channel the customer is sold to through' }) distributionChannelName: string;
  @ApiProperty() partyId: string;
  @ApiProperty({ description: 'The name of the person or company' }) partyName: string;
  @ApiProperty({ enum: ['PERSON', 'COMPANY'] }) partyType: 'PERSON' | 'COMPANY';
  @ApiProperty({ type: String, nullable: true }) paymentTermId: string | null;
  @ApiProperty({ type: String, nullable: true }) paymentTermName: string | null;
  @ApiProperty({ enum: CUSTOMER_TAX_LIABILITIES }) taxLiability: (typeof CUSTOMER_TAX_LIABILITIES)[number];
  @ApiProperty({ description: 'Whether selling to the customer is stopped' }) isBlocked: boolean;
  @ApiProperty({ description: 'Why the customer is not sold to; null while not blocked', type: String, nullable: true })
  blockReason: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}

export class CustomerTableResponseDto extends TableResponseDto<CustomerResponseDto> {
  @ApiProperty({ type: [CustomerResponseDto] })
  declare result: CustomerResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiProperty({ type: String, nullable: true })
  declare activeViewId: string | null;
}
