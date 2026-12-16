import { Field, InputType } from '@nestjs/graphql';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

const ITEM_TYPES = ['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'];
const TRACKING_TYPES = ['QUANTITY', 'LOT', 'LOT_SERIAL', 'SERIAL'];
const PICK_STRATEGIES = ['NONE', 'FIFO', 'FEFO'];

@InputType()
export class CreateInventoryItemInput {
  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @Field(() => String)
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @IsCode()
  sku: string;

  @Field(() => String)
  @IsEnum(ITEM_TYPES)
  type: string;

  @Field(() => String)
  @IsEnum(TRACKING_TYPES)
  tracking: 'QUANTITY' | 'LOT' | 'LOT_SERIAL' | 'SERIAL';

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEnum(PICK_STRATEGIES)
  pickStrategy?: 'NONE' | 'FIFO' | 'FEFO';

  @Field(() => String)
  @IsUUID('7')
  categoryId: string;

  @Field(() => String, { nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @Field(() => String)
  @IsUUID('7')
  uomId: string;

  @Field(() => String)
  @IsUUID('7')
  taxClassId: string;

  @Field(() => String, { nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string | null;
}

@InputType()
export class UpdateInventoryItemInput {
  @Field(() => String, { nullable: true })
  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @Field(() => String, { nullable: true })
  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  sku?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEnum(ITEM_TYPES)
  type?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsUUID('7')
  categoryId?: string;

  @Field(() => String, { nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEnum(PICK_STRATEGIES)
  pickStrategy?: 'NONE' | 'FIFO' | 'FEFO';

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsUUID('7')
  taxClassId?: string;

  @Field(() => String, { nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string | null;
}
