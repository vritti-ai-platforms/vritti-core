import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { QuotationsTable } from './QuotationsTable';

export const QuotationsPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Quotations"
      description="Record the quotations your suppliers send and post them to update the prices your sites pay"
    />
    <QuotationsTable />
  </div>
);
