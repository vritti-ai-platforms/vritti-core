import type React from 'react';
import type { SupplierQuotationsBinding } from '../../bindings';
import { QuotationListAction } from './authoring/QuotationListAction';
import { QuotationsTable } from './QuotationsTable';

interface QuotationsTabProps {
  binding: SupplierQuotationsBinding;
  supplierId: string;
}

// A supplier's quotations; authoring adds the toolbar action and the posting columns
export const QuotationsTab: React.FC<QuotationsTabProps> = ({ binding, supplierId }) => {
  const quotationsTableQuery = binding.useTable(supplierId);
  const quotationPath = binding.useQuotationPath();
  const authoring = binding.authoring;

  return (
    <QuotationsTable
      query={quotationsTableQuery}
      slug={binding.tableSlug(supplierId)}
      queryKey={binding.tableKey(supplierId)}
      permission={binding.permissions.view}
      quotationPath={quotationPath}
      showPosting={!!authoring}
      toolbarAction={
        authoring && <QuotationListAction authoring={authoring} supplierId={supplierId} quotationPath={quotationPath} />
      }
      emptyState={binding.emptyState}
    />
  );
};
