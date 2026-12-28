import { PageContent } from '@vritti/quantum-ui/PageContent';
import { useState } from 'react';
import { useUomMeasures } from '@/hooks/organization/uom-measures';
import { UomMeasureDetailPanel } from '../components/UomMeasureDetailPanel';
import { UomMeasuresPanel } from '../components/UomMeasuresPanel';

// What units can measure, beside the units of the one picked
export const MeasuresTab = () => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const { data: measures = [], isLoading } = useUomMeasures();
  const selected = measures.find((measure) => measure.key === selectedKey);

  return (
    <PageContent mode="stepper">
      <UomMeasuresPanel measures={measures} isLoading={isLoading} selectedKey={selectedKey} onSelect={setSelectedKey} />
      <UomMeasureDetailPanel measure={selected} onDeleted={() => setSelectedKey(null)} />
    </PageContent>
  );
};
