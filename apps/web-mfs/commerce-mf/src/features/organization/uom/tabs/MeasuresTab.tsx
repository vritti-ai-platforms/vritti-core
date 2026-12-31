import { PageContent } from '@vritti/quantum-ui/PageContent';
import { useState } from 'react';
import { UomMeasureDetailPanel } from '../components/UomMeasureDetailPanel';
import { UomMeasuresPanel } from '../components/UomMeasuresPanel';

// What units can measure, beside the units of the one picked
export const MeasuresTab = () => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  return (
    <PageContent mode="tab">
      <UomMeasuresPanel selectedKey={selectedKey} onSelect={setSelectedKey} />
      <UomMeasureDetailPanel measureKey={selectedKey} onDeleted={() => setSelectedKey(null)} />
    </PageContent>
  );
};
