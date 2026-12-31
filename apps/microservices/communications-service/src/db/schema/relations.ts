import { defineRelations } from '@vritti/api-sdk/drizzle-orm';
import * as schema from './index';

export const relations = defineRelations(schema, () => ({}));

// Gives every repository's `query` the columns and relations of its table
declare global {
  interface DrizzleSchema {
    relations: typeof relations;
  }
}
