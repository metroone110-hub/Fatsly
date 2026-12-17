import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { parse } from 'node:url';
import next from 'next';
import { WebSocket, WebSocketServer } from 'ws';

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = Number(process.env.PORT || 3000);

const REQUEST_TTL_MS = 10 * 60 * 1000;

interface DemandRequestEntry {
  label: string;
  lat?: number;
  lng?: number;
  ts: number;
}

interface SnapshotShape {
  activeOrders: number;
  pendingCount: number;
  inDeliveryCount: number;
  completedCount: number;
  estimatedWaitMin: number;
  demandLevel: 'calme' | 'moderee' | 'forte';
  demandLabel: string;
  onlineClients: number;
  activeRequests: number;
  wsActive: boolean;
  updatedAt: string;
}

interface NotificationShape {
  id: string;
  type: 'order:created' | 'order:status_updated' | 'demand:request' | 'catalog:updated';
  message: string;
  orderId?: string;
  trackingCode?: string;
  status?: string;
  createdAt: string;
}

const clients = new Set<WebSocket>();
let demandRequests: DemandRequestEntry[] = [];
let lastSnapshot: SnapshotShape | null = null;
let notifications: NotificationShape[] = [];

function pruneRequests(): number {
  const cutoff = Date.now() - REQUEST_TTL_MS;
  demandRequests = demandRequests.filter((r) => r.ts > cutoff);
  return demandRequests.length;
}

function broadcastJson(payload: Record<string, unknown>) {
  const serialized = JSON.stringify(payload);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

function recomputeSnapshotWithOnline(): SnapshotShape {
  const activeRequests = pruneRequests();
  const basePending = lastSnapshot?.pendingCount ?? 0;
  const baseDelivery = lastSnapshot?.inDeliveryCount ?? 0;
  const baseCompleted = lastSnapshot?.completedCount ?? 0;
  const loadScore = basePending + activeRequests;
  const estimatedWaitMin = loadScore === 0 ? 0 : Math.min(45, loadScore * 7);

  let demandLevel: SnapshotShape['demandLevel'] = 'calme';
  let demandLabel = 'Calme';
  if (loadScore >= 5) {
    demandLevel = 'forte';
    demandLabel = 'Forte';
  } else if (loadScore >= 2) {
    demandLevel = 'moderee';
    demandLabel = 'Modérée';
  }

  const nextSnap: SnapshotShape = {
    activeOrders: basePending + baseDelivery,
    pendingCount: basePending,
    inDeliveryCount: baseDelivery,
    completedCount: baseCompleted,
    estimatedWaitMin,
    demandLevel,
    demandLabel,
    onlineClients: clients.size,
    activeRequests,
    wsActive: true,
    updatedAt: new Date().toISOString(),
  };
  lastSnapshot = nextSnap;
  return nextSnap;
}

const globalHub = globalThis as unknown as {
  __fatslyWsBridge?: {
    broadcast: (payload: Record<string, unknown>) => void;
    getOnlineClients: () => number;
    getActiveRequestsCount: () => number;
    addDemandRequest: (label: string, lat?: number, lng?: number) => number;
    getLastSnapshot: () => SnapshotShape | null;
    setLastSnapshot: (snap: SnapshotShape) => void;
    getNotifications: () => NotificationShape[];
    pushNotification: (n: NotificationShape) => void;
  };
};

globalHub.__fatslyWsBridge = {
  broadcast: broadcastJson,
  getOnlineClients: () => clients.size,
  getActiveRequestsCount: () => pruneRequests(),
  addDemandRequest: (label: string, lat?: number, lng?: number) => {
    demandRequests.push({ label, lat, lng, ts: Date.now() });
    return pruneRequests();
  },
  getLastSnapshot: () => lastSnapshot,
  setLastSnapshot: (snap: SnapshotShape) => {
    lastSnapshot = snap;
  },
  getNotifications: () => notifications,
  pushNotification: (n: NotificationShape) => {
    notifications = [n, ...notifications].slice(0, 12);
  },
};

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

async function hydrateInitialSnapshot() {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/realtime`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { demand?: SnapshotShape };
      if (data.demand) {
        lastSnapshot = { ...data.demand, onlineClients: clients.size, wsActive: true };
      }
    }
  } catch {
    // Hydrated lazily on first HTTP/WS request
  }
}

app.prepare().then(() => {
  const nextUpgradeHandler = app.getUpgradeHandler();
  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', async (ws) => {
    clients.add(ws);

    if (!lastSnapshot) {
      await hydrateInitialSnapshot();
    }

    const initialDemand = recomputeSnapshotWithOnline();
    ws.send(
      JSON.stringify({
        type: 'sync:init',
        demand: initialDemand,
        notifications,
      })
    );

    broadcastJson({
      type: 'presence:update',
      demand: initialDemand,
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          label?: string;
          lat?: number;
          lng?: number;
        };

        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
          return;
        }

        if (msg.type === 'demand:request') {
          const cleanLabel =
            typeof msg.label === 'string' && msg.label.trim()
              ? msg.label.trim().slice(0, 80)
              : 'Abidjan';
          demandRequests.push({
            label: cleanLabel,
            lat: typeof msg.lat === 'number' ? msg.lat : undefined,
            lng: typeof msg.lng === 'number' ? msg.lng : undefined,
            ts: Date.now(),
          });
          const updated = recomputeSnapshotWithOnline();
          const evt: NotificationShape = {
            id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'demand:request',
            message: `Demande de livraison en direct · ${cleanLabel}`,
            createdAt: new Date().toISOString(),
          };
          notifications = [evt, ...notifications].slice(0, 12);
          broadcastJson({
            type: 'demand:update',
            demand: updated,
            notification: evt,
          });
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      const updated = recomputeSnapshotWithOnline();
      broadcastJson({
        type: 'presence:update',
        demand: updated,
      });
    });
  });

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const parsedUrl = parse(req.url || '/', true);
    void handle(req, res, parsedUrl);
  });

  server.on('upgrade', (req, socket, head) => {
    const parsedUrl = parse(req.url || '/', true);
    if (parsedUrl.pathname === '/api/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
      return;
    }
    void nextUpgradeHandler(req, socket, head);
  });

  server.listen(port, hostname, () => {
    console.log(`> FATSLY HTTP + WebSocket server ready on http://${hostname}:${port}`);
    void hydrateInitialSnapshot();
  });
});
