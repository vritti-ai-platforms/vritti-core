import { PROPERTY_TYPES, type PropertyType } from '@commerce/properties/constants/property-type.constants';
import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

export const PropertyTypeEnum = Object.fromEntries(PROPERTY_TYPES.map((type) => [type, type])) as {
  [K in PropertyType]: K;
};
registerEnumType(PropertyTypeEnum, { name: 'PropertyType' });

@ObjectType()
export class Money {
  @Field(() => String)
  currency: string;

  @Field(() => String)
  value: string;
}

@ObjectType()
export class PropertyUnit {
  @Field(() => String)
  symbol: string;

  @Field(() => String)
  name: string;
}

@ObjectType({ description: 'One value of a property. The typed fields are set for the property type they belong to.' })
export class PropertyValue {
  @Field(() => String, {
    description:
      "What a filter names the value by: a list entry's code, a number's size in the base unit of its unit group, " +
      'true or false, or the date',
  })
  key: string;

  @Field(() => String, { description: 'The value as shown, e.g. 250 g' })
  label: string;

  @Field(() => String, { nullable: true, description: 'NUMBER: the figure as entered, a decimal string' })
  number?: string;

  @Field(() => String, { nullable: true, description: 'NUMBER: its size in the base unit of its unit group' })
  baseNumber?: string;

  @Field(() => PropertyUnit, { nullable: true, description: 'NUMBER in a unit group: the unit it was entered in' })
  unit?: PropertyUnit;

  @Field(() => Boolean, { nullable: true, description: 'BOOLEAN: yes or no' })
  boolean?: boolean;

  @Field(() => String, { nullable: true, description: 'DATE: the date, YYYY-MM-DD' })
  date?: string;
}

@ObjectType({ description: 'One property a listing shows, with the value or values it has' })
export class ListingProperty {
  @Field(() => String)
  code: string;

  @Field(() => String)
  name: string;

  @Field(() => PropertyTypeEnum)
  type: PropertyType;

  @Field(() => Boolean, { description: 'Whether the product comes in several values of it, one per variant' })
  isVariant: boolean;

  @Field(() => Int)
  sortOrder: number;

  @Field(() => [PropertyValue])
  values: PropertyValue[];
}

@ObjectType()
export class CatalogListing {
  @Field(() => ID)
  id: string;

  // What a site keys its own product record on — the variant's code, stable across sites
  @Field(() => String)
  code: string;

  @Field(() => String)
  name: string;

  @Field(() => [ListingProperty])
  properties: ListingProperty[];

  @Field(() => Money)
  price: Money;
}
