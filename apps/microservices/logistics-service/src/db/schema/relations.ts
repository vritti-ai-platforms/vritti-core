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
