import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { ItemRulesTab } from './settings/ItemRulesTab';
import { SiteRulesTab } from './settings/SiteRulesTab';

// The purchasing rules of the purchasing organization's sites, site-wide and for single items
export const PurchaseSettingsPage = () => (
  <div className="flex flex-col gap-6">
    <PageHeader title="Site Rules" description="How each site of the purchasing organization buys and receives" />
    <Tabs
      routeParam="tab"
      tabs={[
        { value: 'sites', label: 'Sites', permission: PO_PURCHASES.settings.view, content: <SiteRulesTab /> },
        { value: 'items', label: 'Items', permission: PO_PURCHASES.settings.view, content: <ItemRulesTab /> },
      ]}
    />
  </div>
);
