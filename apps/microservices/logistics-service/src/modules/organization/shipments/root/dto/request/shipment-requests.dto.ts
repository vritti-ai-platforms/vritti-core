import {
  ProviderAccountModeValues,
  type ShipmentPickupType,
  ShipmentPickupTypeValues,
  type ShipmentReturnType,
  ShipmentReturnTypeValues,
} from '@domain/providers/provider-transport';
import { ShipmentPackageInputDto } from '@domain/shipment-packages/dto/request/shipment-package-input.dto';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ShipmentPaymentModeValues } from '@/db/schema';

// Money crosses NATS as a string of minor units (paise): JSON has no bigint, and a float would round
const MINOR_UNITS = /^\d{1,15}$/;

export class ShipmentAddressDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  line1: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  line2?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  city: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  state: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  postalCode: string;

  @IsString()
  @Length(2, 2)
  country: string;
}

export class ShipmentItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  sku?: string;

  @IsInt()
  @Min(1)
  quantity: number;

  // Unit price in minor units
  @IsInt()
  @Min(0)
  price: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string;
}

export class CreateShipmentDto {
  @IsUUID()
  accountId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  providerCode: string;

  @IsIn(ProviderAccountModeValues)
  mode: (typeof ProviderAccountModeValues)[number];

  // Decrypted by core for this one call
  @IsObject()
  credentials: Record<string, string>;

  @IsOptional()
  @IsUUID()
  legalEntityId?: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  referenceType: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  referenceId: string;

  @IsOptional()
  @IsUUID()
  targetId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idempotencyKey: string;

  @IsOptional()
  @IsString()
  @Trim()
  @IsNotEmpty()
  @MaxLength(100)
  clientOrderId?: string;

  // What the provider files the parcel's invoice under: the order number
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  invoiceNumber: string;

  @IsIn(Object.values(ShipmentPaymentModeValues))
  paymentMode: (typeof ShipmentPaymentModeValues)[keyof typeof ShipmentPaymentModeValues];

  @Matches(MINOR_UNITS)
  codAmount: string;

  @Matches(MINOR_UNITS)
  declaredValue: string;

  @IsString()
  @Length(3, 3)
  currency: string;

  @IsOptional()
  @Matches(MINOR_UNITS)
  chargeAmount?: string | null;

  @IsOptional()
  @Matches(MINOR_UNITS)
  chargeTaxAmount?: string | null;

  @IsInt()
  @Min(1)
  weightGrams: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  lengthCm?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  widthCm?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  heightCm?: number;

  @ValidateNested()
  @Type(() => ShipmentAddressDto)
  pickupAddress: ShipmentAddressDto;

  @ValidateNested()
  @Type(() => ShipmentAddressDto)
  deliveryAddress: ShipmentAddressDto;

  @ValidateNested()
  @Type(() => ShipmentAddressDto)
  returnAddress: ShipmentAddressDto;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ShipmentItemDto)
  items: ShipmentItemDto[];

  // The packages the parcel is made of, kept with the shipment; a caller that does not pack sends none
  @IsOptional()
  @IsArray()
  @ArrayUnique((item: ShipmentPackageInputDto) => item.packageId)
  @ValidateNested({ each: true })
  @Type(() => ShipmentPackageInputDto)
  packages?: ShipmentPackageInputDto[];

  // When the provider is asked to collect, as India's wall clock; only a provider that must be asked reads them
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  pickupDate?: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  pickupTime?: string;

  // A contact email for the pickup place; only a provider that registers pickup places reads it
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  pickupEmail?: string;

  // Who hands the parcel over and where an undelivered one goes back; only a provider that offers the choice reads them
  @IsOptional()
  @IsIn(ShipmentPickupTypeValues)
  pickupType?: ShipmentPickupType;

  @IsOptional()
  @IsIn(ShipmentReturnTypeValues)
  returnType?: ShipmentReturnType;
}

export class CancelShipmentDto {
  @IsUUID()
  shipmentId: string;

  // Decrypted by core for this one call
  @IsObject()
  credentials: Record<string, string>;
}

export class TargetShipmentsDto {
  @IsUUID()
  targetId: string;
}
