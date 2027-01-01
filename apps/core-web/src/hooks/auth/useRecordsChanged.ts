import { loadRemote } from '@module-federation/enhanced/runtime';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import type { RecordsChangedEvent } from '@vritti/platform/activity';
import { useCallback, useEffect, useRef } from 'react';

// Changes arriving within this time of each other are read once, as when many records are saved together
const JOIN_MS = 300;

// What a service's web app exposes as `<service>/RecordChanges`: it knows which of its screens show a record
interface RecordChanges {
  readChangedRecords(queryClient: QueryClient, types: string[]): void;
}

async function readAgain(queryClient: QueryClient, service: string, types: string[]): Promise<void> {
  try {
    const exposed = await loadRemote<RecordChanges>(`${service}/RecordChanges`);
    exposed?.readChangedRecords(queryClient, types);
  } catch (error) {
    console.error(`[records-changed] Failed to load ${service}/RecordChanges:`, error);
  }
}

// Returns what to call for each message about records others changed: what is on screen and shows them is read again
export function useRecordsChanged(): (event: RecordsChangedEvent) => void {
  const queryClient = useQueryClient();
  const waiting = useRef(new Map<string, Set<string>>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  return useCallback(
    ({ service, records }) => {
      const types = waiting.current.get(service) ?? new Set();
      for (const { type } of records) types.add(type);
      waiting.current.set(service, types);

      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const changed = [...waiting.current];
        waiting.current.clear();
        for (const [name, changedTypes] of changed) void readAgain(queryClient, name, [...changedTypes]);
      }, JOIN_MS);
    },
    [queryClient],
  );
}
