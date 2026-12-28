import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';

// One physical stock segment for an inventory item (read-only) — a quant at a (location, lot, cost) batch.
@ObjectType()
export class InventoryItemQuant {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  locationId: string;

  @Field(() => String, { nullable: true })
  locationName: string | null;

  @Field(() => String, { nullable: true })
  locationPath: string | null;

  @Field(() => ID, { nullable: true })
  lotId: string | null;

  @Field(() => String, { nullable: true })
  lotNumber: string | null;

  @Field(() => Float)
  quantity: number;

  @Field(() => Float)
  reservedQuantity: number;

  @Field(() => Float)
  availableQuantity: number;

  // Pieces, for an item counted in pieces of its own weight
  @Field(() => Int, { nullable: true })
  packQty: number | null;

  @Field(() => Int, { nullable: true })
  availablePackQty: number | null;

  @Field(() => String, { nullable: true })
  packUomSymbol: string | null;

  @Field(() => String, { nullable: true })
  manufacturingDate: string | null;

  @Field(() => String, { nullable: true })
  expiryDate: string | null;

  @Field(() => String)
  createdAt: string;
}

// Relay Cursor Connection — Apollo's relayStylePagination merges pages in the client cache.
@ObjectType()
export class InventoryItemQuantPageInfo {
  @Field(() => Boolean)
  hasNextPage: boolean;

  @Field(() => String, { nullable: true })
  endCursor: string | null;
}

@ObjectType()
export class InventoryItemQuantEdge {
  @Field(() => String)
  cursor: string;

  @Field(() => InventoryItemQuant)
  node: InventoryItemQuant;
}

@ObjectType()
export class InventoryItemQuantConnection {
  @Field(() => [InventoryItemQuantEdge])
  edges: InventoryItemQuantEdge[];

  @Field(() => InventoryItemQuantPageInfo)
  pageInfo: InventoryItemQuantPageInfo;
}
