import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { MeasuresTab } from './tabs/MeasuresTab';
import { PackingUnitsTab } from './tabs/PackingUnitsTab';

// The units the organization counts and measures in: those of the standard list it turned on, and its own
export const UomPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader
      title="Units of Measure"
      description="Turn on the units you use. Only units that are on can be picked on items and documents."
      activityTo="activity"
      activityPermission={ORG_UOM.activity.view}
    />
    <Tabs
      tabs={[
        { value: 'measures', label: 'Measures', permission: ORG_UOM.dim.view, content: <MeasuresTab /> },
        { value: 'packing', label: 'Packing Units', permission: ORG_UOM.view, content: <PackingUnitsTab /> },
      ]}
      defaultValue="measures"
      contentClassName="block"
    />
  </div>
);
