import { defineRelations } from '@vritti/api-sdk/drizzle-orm';
import * as schema from './index';

export const relations = defineRelations(schema, (r) => ({
  shipments: {
    packages: r.many.shipmentPackages(),
  },
  shipmentPackages: {
    shipment: r.one.shipments({
      from: r.shipmentPackages.shipmentId,
      to: r.shipments.id,
    }),
  },
}));

// Gives every repository's `query` the columns and relations of its table
declare global {
  interface DrizzleSchema {
    relations: typeof relations;
  }
}
