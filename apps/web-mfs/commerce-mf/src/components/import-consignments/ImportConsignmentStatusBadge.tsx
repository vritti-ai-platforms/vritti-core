import { Badge } from '@vritti/quantum-ui/Badge';
import { type ImportConsignmentStatus, importConsignmentStatusConfig } from '@/schemas/import-consignments';

export const ImportConsignmentStatusBadge = ({ status }: { status: ImportConsignmentStatus }) => {
  const { label, variant } = importConsignmentStatusConfig[status];
  return <Badge variant={variant}>{label}</Badge>;
};
