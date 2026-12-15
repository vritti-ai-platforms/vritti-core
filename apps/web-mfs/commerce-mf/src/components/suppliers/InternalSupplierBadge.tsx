import { Badge } from '@vritti/quantum-ui/Badge';
import type { SupplyingSite } from '@/schemas/suppliers';

interface InternalSupplierBadgeProps {
  site: SupplyingSite;
}

export const InternalSupplierBadge = ({ site }: InternalSupplierBadgeProps) => (
  <Badge variant="info">{`Internal · ${site.name}`}</Badge>
);
