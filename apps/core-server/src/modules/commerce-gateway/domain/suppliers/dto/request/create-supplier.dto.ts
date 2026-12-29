import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { Equals, IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { SupplierKindValues } from '../../constants/supplier.constants';

class CreateSupplierFieldsDto {
  @Trim({ nullify: true })
  @ApiPropertyOptional({ description: 'Additional notes', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @ApiProperty({ description: 'Stop buying from the supplier in every purchasing organization', example: false })
  @IsBoolean()
  purchasingBlocked: boolean;

  @ApiProperty({
    description: "Stop posting the supplier's invoices and payments in every legal entity",
    example: false,
  })
  @IsBoolean()
  postingBlocked: boolean;

  @ApiProperty({ description: 'Whether the supplier is active', example: true })
  @IsBoolean()
  isActive: boolean;
}

export class CreateExternalSupplierDto extends CreateSupplierFieldsDto {
  @ApiProperty({ description: 'Another business or person', enum: [SupplierKindValues.EXTERNAL] })
  @Equals(SupplierKindValues.EXTERNAL)
  kind: typeof SupplierKindValues.EXTERNAL;

  @ApiProperty({ description: 'The party (COMPANY or PERSON) this supplier represents' })
  @IsUUID('7')
  partyId: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Supplier code, unique in the organization', example: 'sup-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @IsCode()
  code: string;

  @ApiProperty({ description: 'Whether it may bill the freight of any order', example: false })
  @IsBoolean()
  isCarrier: boolean;

  @ApiProperty({ description: 'Whether it may bill the customs of any order', example: false })
  @IsBoolean()
  isCustomsAgent: boolean;

  @ApiProperty({ description: 'Whether it may bill the insurance of an import', example: false })
  @IsBoolean()
  isInsurer: boolean;
}

export class CreateInternalSupplierDto extends CreateSupplierFieldsDto {
  @ApiProperty({
    description: "A site of ours, supplying the others by stock transfer under its legal entity's company and its code",
    enum: [SupplierKindValues.INTERNAL],
  })
  @Equals(SupplierKindValues.INTERNAL)
  kind: typeof SupplierKindValues.INTERNAL;

  @ApiProperty({ description: "The company of the site's legal entity" })
  @IsUUID('7')
  partyId: string;

  @ApiProperty({ description: 'The active site of the organization that supplies, one of that legal entity' })
  @IsUUID('7')
  siteId: string;
}

export type CreateSupplierDto = CreateExternalSupplierDto | CreateInternalSupplierDto;

export const CREATE_SUPPLIER_DTOS = {
  [SupplierKindValues.EXTERNAL]: CreateExternalSupplierDto,
  [SupplierKindValues.INTERNAL]: CreateInternalSupplierDto,
} as const;
