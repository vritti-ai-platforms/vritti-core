import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const CUSTOMER_TAX_LIABILITIES = ['LIABLE', 'EXEMPT'] as const;

export class CreateCustomerDto {
  @ApiProperty({ description: 'A channel the sales organization sells through', format: 'uuid' })
  @IsUUID('7')
  distributionChannelId: string;

  @ApiProperty({ description: 'The person or company to sell to', format: 'uuid' })
  @IsUUID('7')
  partyId: string;

  @ApiPropertyOptional({ description: 'The payment term the customer is sold to on', format: 'uuid' })
  @IsOptional()
  @IsUUID('7')
  paymentTermId?: string;

  @ApiProperty({
    enum: CUSTOMER_TAX_LIABILITIES,
    description: 'Whether tax is charged on what the customer buys; EXEMPT makes every tax from the tax rules nothing',
  })
  @IsIn(CUSTOMER_TAX_LIABILITIES)
  taxLiability: (typeof CUSTOMER_TAX_LIABILITIES)[number];
}

export class UpdateCustomerDto {
  @ApiPropertyOptional({
    description: 'The payment term the customer is sold to on; left out, the customer has none of their own',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  paymentTermId?: string;

  @ApiProperty({ enum: CUSTOMER_TAX_LIABILITIES, description: 'Whether tax is charged on what the customer buys' })
  @IsIn(CUSTOMER_TAX_LIABILITIES)
  taxLiability: (typeof CUSTOMER_TAX_LIABILITIES)[number];
}

export class SetCustomerBlockedDto {
  @ApiProperty({ description: 'True stops selling to the customer, false starts again' })
  @IsBoolean()
  isBlocked: boolean;

  @ApiPropertyOptional({ description: 'Why the customer is not sold to; required when blocking' })
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  blockReason?: string;
}
