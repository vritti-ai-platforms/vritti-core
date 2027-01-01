import { ORG_IMPORT_RULES } from '@vritti/commerce-permissions/import-rules';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { ImportRulesActivity } from './ImportRulesActivity';
import { ChargesTab } from './tabs/ChargesTab';
import { TariffsTab } from './tabs/TariffsTab';
import { ValueRulesTab } from './tabs/ValueRulesTab';

// How each country charges imports: the duties, taxes and fees it charges, what each comes to for which goods, and what
// it counts in the value it charges on
export const ImportRulesPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Import Rules"
      description="The duties and taxes each country charges on goods from abroad. Imports are worked out from them until customs assesses them."
      activity={{
        title: 'Import Rules Activity',
        description: 'Who added, changed and deleted charges, tariffs and customs value rules',
        permission: ORG_IMPORT_RULES.activity.view,
        content: <ImportRulesActivity />,
      }}
    />
    <Tabs
      tabs={[
        { value: 'charges', label: 'Charges', permission: ORG_IMPORT_RULES.view, content: <ChargesTab /> },
        { value: 'tariffs', label: 'Tariffs', permission: ORG_IMPORT_RULES.tariffs.view, content: <TariffsTab /> },
        {
          value: 'customs-value',
          label: 'Customs Value',
          permission: ORG_IMPORT_RULES.customsValue.view,
          content: <ValueRulesTab />,
        },
      ]}
      defaultValue="charges"
    />
  </div>
);
