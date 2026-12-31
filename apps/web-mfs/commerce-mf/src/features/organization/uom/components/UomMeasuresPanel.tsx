import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageContentPanel, SidePanelListItem } from '@vritti/quantum-ui/PageContent';
import { SearchBar } from '@vritti/quantum-ui/SearchBar';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Plus, Ruler } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { useUomMeasures } from '@/hooks/organization/uom-measures';
import { AddUomMeasureDialog } from '../forms/AddUomMeasureDialog';

interface UomMeasuresPanelProps {
  selectedKey: string | null;
  onSelect: (key: string) => void;
}

// Lists the measures, each with how many of its units are on
export const UomMeasuresPanel: React.FC<UomMeasuresPanelProps> = ({ selectedKey, onSelect }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const { data: measures = [], isLoading, isError, refetch } = useUomMeasures(searchQuery);
  const addDialog = useDialog();

  return (
    <>
      <PageContentPanel
        header={
          <div className="flex items-center gap-2">
            <SearchBar placeholder="Search measures..." onDebouncedChange={setSearchQuery} debounceMs={250} />
            <Button
              variant="outline"
              size="icon"
              aria-label="Add Measure"
              onClick={addDialog.open}
              permission={ORG_UOM.measures.add}
            >
              <Plus className="size-4" />
            </Button>
          </div>
        }
        headerClassName="shrink-0"
        isLoading={isLoading}
        isError={isError}
        errorTitle="Couldn't load measures"
        onRetry={refetch}
        isEmpty={measures.length === 0}
        emptyState={<Empty icon={<Ruler />} title="No results" description="Try a different search term" />}
      >
        <div className="space-y-1 p-2">
          {measures.map((measure) => (
            <SidePanelListItem
              key={measure.key}
              active={selectedKey === measure.key}
              onClick={() => onSelect(measure.key)}
            >
              <div className="flex items-center justify-between gap-2">
                <Typography variant="body2" className="truncate font-medium">
                  {measure.name}
                </Typography>
                {measure.unitsOn > 0 && <Badge variant="secondary">{measure.unitsOn} on</Badge>}
              </div>
            </SidePanelListItem>
          ))}
        </div>
      </PageContentPanel>

      <Dialog
        handle={addDialog}
        icon={Ruler}
        title="Add Measure"
        description="Something you measure that is not in the list, e.g. hardness."
        content={(close) => (
          <AddUomMeasureDialog
            onSuccess={(key) => {
              onSelect(key);
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
