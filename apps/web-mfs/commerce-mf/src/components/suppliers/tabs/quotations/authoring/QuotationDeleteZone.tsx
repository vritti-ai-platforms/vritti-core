import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { QuotationSlotProps } from '@/components/suppliers/bindings';

// Removes the quotation from everywhere it is posted — deleting its prices there — then deletes it
export const QuotationDeleteZone: React.FC<QuotationSlotProps> = ({ authoring, supplierId, quotation }) => {
  const navigate = useNavigate();
  const deleteMutation = authoring.useDelete(supplierId, {
    onSuccess: () => navigate('../../quotations', { relative: 'path' }),
  });
  const lockReason = quotation.canWrite
    ? undefined
    : `Owned by ${quotation.purchasingOrganizationName}, which deletes it`;

  return (
    <DangerZone
      title="Delete this quotation"
      description="Removes its posting — deleting its prices — and then deletes it."
      buttonText="Delete Quotation"
      permission={authoring.permissions.delete}
      confirm={{
        title: `Delete quotation "${quotation.quotationNumber}"?`,
        description: quotation.postedAt
          ? 'Its posting is removed first: its prices are deleted and the prices they replaced apply again.'
          : 'The draft and its lines are deleted.',
        confirmLabel: 'Delete',
        variant: 'destructive',
      }}
      onClick={() => deleteMutation.mutate(quotation.id)}
      isLoading={deleteMutation.isPending}
      disabled={!!lockReason || deleteMutation.isPending}
      warning={lockReason}
      showWarning={!!lockReason}
    />
  );
};
