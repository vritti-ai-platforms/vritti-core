import { ORG_EXCHANGE_RATES } from '@vritti/commerce-permissions/exchange-rates';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { Empty } from '@vritti/quantum-ui/Empty';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { FileText } from 'lucide-react';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useExchangeRateSettings, useUpdateExchangeRateSettings } from '@/hooks/organization/exchange-rates';
import {
  type ExchangeRateSettings,
  type ExchangeRateSettingsFormData,
  exchangeRateSettingsSchema,
} from '@/schemas/exchange-rates';
import { ExchangeRateTypeSelector } from '@/selectors/exchange-rate-type';

// Which rate type purchasing, sales, invoices and customs each convert at
export const DocumentRateTypesTab: React.FC = () => {
  const { data: settings, isLoading } = useExchangeRateSettings();
  if (isLoading || settings === undefined) return null;
  if (settings === null) {
    return (
      <Empty
        icon={<FileText />}
        title="No rate type yet"
        description="Add a rate type on the Rate Types tab; documents then convert at it."
      />
    );
  }
  return <DocumentRateTypesForm settings={settings} />;
};

const DocumentRateTypesForm: React.FC<{ settings: ExchangeRateSettings }> = ({ settings }) => {
  const form = useForm<ExchangeRateSettingsFormData>({
    resolver: zodResolver(exchangeRateSettingsSchema),
    defaultValues: settings,
  });
  const updateMutation = useUpdateExchangeRateSettings();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rate Type by Document</CardTitle>
      </CardHeader>
      <CardContent>
        <Form form={form} mutation={updateMutation} className="grid max-w-xl grid-cols-1 gap-4">
          <ExchangeRateTypeSelector name="purchasingRateTypeId" label="Purchasing" clearable={false} />
          <ExchangeRateTypeSelector name="salesRateTypeId" label="Sales" clearable={false} />
          <ExchangeRateTypeSelector name="invoiceRateTypeId" label="Invoices" clearable={false} />
          <ExchangeRateTypeSelector name="customsRateTypeId" label="Customs" clearable={false} />
          <Button type="submit" className="justify-self-start" permission={ORG_EXCHANGE_RATES.documents.edit}>
            Save
          </Button>
        </Form>
      </CardContent>
    </Card>
  );
};
