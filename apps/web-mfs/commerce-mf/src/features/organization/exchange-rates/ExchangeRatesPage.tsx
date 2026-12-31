import { ORG_EXCHANGE_RATES } from '@vritti/commerce-permissions/exchange-rates';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { DocumentRateTypesTab } from './tabs/DocumentRateTypesTab';
import { RatesTab } from './tabs/RatesTab';
import { RateTypesTab } from './tabs/RateTypesTab';

// The organization's exchange rates: the rates themselves, the kinds of rate it keeps, and which kind purchasing,
// sales, invoices and customs convert at
export const ExchangeRatesPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Exchange Rates"
      description="What one currency is worth in another, from a day on. New orders and invoices start from the rate in force on their date."
    />
    <Tabs
      tabs={[
        { value: 'rates', label: 'Rates', permission: ORG_EXCHANGE_RATES.view, content: <RatesTab /> },
        { value: 'types', label: 'Rate Types', permission: ORG_EXCHANGE_RATES.types.view, content: <RateTypesTab /> },
        {
          value: 'documents',
          label: 'Documents',
          permission: ORG_EXCHANGE_RATES.documents.view,
          content: <DocumentRateTypesTab />,
        },
      ]}
      defaultValue="rates"
    />
  </div>
);
