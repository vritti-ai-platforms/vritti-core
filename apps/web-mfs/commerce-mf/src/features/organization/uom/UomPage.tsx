import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { MeasuresTab } from './tabs/MeasuresTab';
import { PackingUnitsTab } from './tabs/PackingUnitsTab';
import { UomActivity } from './UomActivity';

// The units the organization counts and measures in: those of the standard list it added, and its own
export const UomPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Units of Measure"
      description="Add the units you use. Only those can be picked on items and documents."
      activity={{
        title: 'Units of Measure Activity',
        description: 'Who added, changed and removed units and measures',
        permission: ORG_UOM.activity.view,
        content: <UomActivity />,
      }}
    />
    <Tabs
      tabs={[
        { value: 'measures', label: 'Measures', permission: ORG_UOM.measures.view, content: <MeasuresTab /> },
        { value: 'packing', label: 'Packing Units', permission: ORG_UOM.view, content: <PackingUnitsTab /> },
      ]}
      defaultValue="measures"
    />
  </div>
);
