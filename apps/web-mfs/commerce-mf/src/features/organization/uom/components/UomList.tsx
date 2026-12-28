import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Card } from '@vritti/quantum-ui/Card';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PermissionGate } from '@vritti/quantum-ui/PermissionGate';
import { SearchBar } from '@vritti/quantum-ui/SearchBar';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Ruler } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { useUoms } from '@/hooks/organization/uom';
import type { UomData } from '@/schemas/uom';
import { UomRow } from './UomRow';

const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e', 'f'];

// Whether a unit's name, symbol or code holds what was searched for
function matches(unit: UomData, search: string): boolean {
  const text = search.trim().toLowerCase();
  return [unit.name, unit.symbol, unit.unCode].some((part) => part?.toLowerCase().includes(text));
}

interface UomListProps {
  // The measure whose units are listed; the packing units without one
  measureKey: string | undefined;
  actions: React.ReactNode;
}

// A measure's units or the packing units, each turned on or off with its switch
export const UomList: React.FC<UomListProps> = ({ measureKey, actions }) => {
  const [search, setSearch] = useState('');
  const { data: units = [], isLoading } = useUoms(measureKey);
  const shown = units.filter((unit) => matches(unit, search));

  return (
    <PermissionGate permission={ORG_UOM.view}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <SearchBar placeholder="Search units..." value={search} onChange={setSearch} />
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        </div>
        <Card className="gap-0 divide-y py-0">
          {isLoading &&
            SKELETON_ROWS.map((row) => (
              <div key={row} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-7 rounded-full" />
                <Skeleton className="h-4 w-40" />
              </div>
            ))}
          {!isLoading && shown.length === 0 && (
            <Empty
              icon={<Ruler />}
              title={search ? 'No results' : 'No units yet'}
              description={
                search ? 'Try a different search term' : 'The first unit you add is the one others are sized in.'
              }
            />
          )}
          {shown.map((unit) => (
            <UomRow key={unit.id ?? unit.unCode} unit={unit} />
          ))}
        </Card>
      </div>
    </PermissionGate>
  );
};
