import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import type EventSource from 'react-native-sse';

// The server says something every 30 seconds, so a longer silence means the connection has died without saying so
const SILENT_MS = 75_000;
// After the app was in the background, one missed heartbeat is enough to doubt the connection
const DOUBTFUL_MS = 35_000;
const RETRY_MS = [2_000, 5_000, 15_000, 30_000];

interface LiveConnectionOptions<TEvent extends string> {
  /** Opens a new connection, or returns null when the server can't be reached now. */
  connect: () => Promise<EventSource<TEvent> | null>;
  events: readonly TEvent[];
  /** Returns `false` when the server has no use for this connection, and another is opened. */
  onEvent: (type: TEvent, data: string) => boolean;
  /** Called each time a connection opens; `again` after an earlier one was lost. */
  onOpen: (again: boolean) => void;
}

// Keeps one server connection open until stopped: it opens a new one after a drop, a silence, a change of network, or
// when the app comes back. Returns what stops it
export function keepConnected<TEvent extends string>({
  connect,
  events,
  onEvent,
  onOpen,
}: LiveConnectionOptions<TEvent>): () => void {
  let source: EventSource<TEvent> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Counts the connections asked for, so what an abandoned one still says is ignored
  let attempt = 0;
  let failures = 0;
  let heardAt = 0;
  let opened = false;

  const drop = () => {
    attempt += 1;
    clearTimeout(timer);
    source?.removeAllEventListeners();
    source?.close();
    source = null;
  };

  const retry = () => {
    drop();
    timer = setTimeout(open, RETRY_MS[Math.min(failures, RETRY_MS.length - 1)]);
    failures += 1;
  };

  const heard = () => {
    heardAt = Date.now();
    clearTimeout(timer);
    timer = setTimeout(retry, SILENT_MS);
  };

  async function open() {
    drop();
    const mine = attempt;
    heard();
    const next = await connect().catch(() => null);
    if (mine !== attempt) {
      next?.close();
      return;
    }
    if (!next) {
      retry();
      return;
    }
    source = next;
    // The library opens it once, and again when the server ends it, which it tells in no other way
    const begin = next.open.bind(next);
    let begun = false;
    next.open = () => {
      if (mine !== attempt) return;
      if (begun) retry();
      else begin();
      begun = true;
    };
    next.addEventListener('open', () => {
      heard();
      onOpen(opened);
      opened = true;
    });
    next.addEventListener('error', retry);
    for (const type of events) {
      next.addEventListener(type, (event) => {
        heard();
        if (!('data' in event) || !event.data) return;
        if (onEvent(type, event.data)) failures = 0;
        else retry();
      });
    }
  }

  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active' && Date.now() - heardAt > DOUBTFUL_MS) void open();
  });

  // A connection doesn't survive moving from Wi-Fi to mobile data, or losing both
  let network: string | undefined;
  const stopNetwork = NetInfo.addEventListener(({ type, isConnected }) => {
    if (type === 'unknown') return;
    const changed = network !== undefined && network !== type;
    network = type;
    if (changed && isConnected) void open();
  });

  void open();

  return () => {
    appState.remove();
    stopNetwork();
    drop();
  };
}
