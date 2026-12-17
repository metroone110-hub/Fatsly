import { Order } from './types';

export interface LiveDemandNotification {
  id: string;
  type: 'order:created' | 'order:status_updated' | 'demand:request' | 'catalog:updated';
  message: string;
  orderId?: string;
  trackingCode?: string;
  status?: string;
  createdAt: string;
}

export interface LiveDemandSnapshot {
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

export interface FatslyWsBridge {
  broadcast: (payload: Record<string, unknown>) => void;
  getOnlineClients: () => number;
  getActiveRequestsCount: () => number;
  addDemandRequest: (label: string, lat?: number, lng?: number) => number;
  getLastSnapshot: () => LiveDemandSnapshot | null;
  setLastSnapshot: (snap: LiveDemandSnapshot) => void;
  getNotifications: () => LiveDemandNotification[];
  pushNotification: (n: LiveDemandNotification) => void;
}

const REQUEST_TTL_MS = 10 * 60 * 1000;

const globalHub = globalThis as unknown as {
  __fatslyWsBridge?: FatslyWsBridge;
  __fatslyFallbackRequests?: Array<{ label: string; ts: number }>;
  __fatslyFallbackSnapshot?: LiveDemandSnapshot | null;
  __fatslyFallbackNotifications?: LiveDemandNotification[];
};

export function getRealtimeBridge(): FatslyWsBridge {
  if (globalHub.__fatslyWsBridge) {
    return globalHub.__fatslyWsBridge;
  }

  if (!globalHub.__fatslyFallbackRequests) {
    globalHub.__fatslyFallbackRequests = [];
  }
  if (!globalHub.__fatslyFallbackNotifications) {
    globalHub.__fatslyFallbackNotifications = [];
  }

  const pruneFallbackRequests = () => {
    const cutoff = Date.now() - REQUEST_TTL_MS;
    globalHub.__fatslyFallbackRequests = (globalHub.__fatslyFallbackRequests || []).filter(
      (r) => r.ts > cutoff
    );
    return globalHub.__fatslyFallbackRequests.length;
  };

  return {
    broadcast: () => {},
    getOnlineClients: () => 0,
    getActiveRequestsCount: () => pruneFallbackRequests(),
    addDemandRequest: (label: string) => {
      globalHub.__fatslyFallbackRequests = globalHub.__fatslyFallbackRequests || [];
      globalHub.__fatslyFallbackRequests.push({ label, ts: Date.now() });
      return pruneFallbackRequests();
    },
    getLastSnapshot: () => globalHub.__fatslyFallbackSnapshot || null,
    setLastSnapshot: (snap: LiveDemandSnapshot) => {
      globalHub.__fatslyFallbackSnapshot = snap;
    },
    getNotifications: () => globalHub.__fatslyFallbackNotifications || [],
    pushNotification: (n: LiveDemandNotification) => {
      globalHub.__fatslyFallbackNotifications = [
        n,
        ...(globalHub.__fatslyFallbackNotifications || []),
      ].slice(0, 12);
    },
  };
}

export function computeDemandSnapshot(orders: Order[]): LiveDemandSnapshot {
  const bridge = getRealtimeBridge();
  const pendingCount = orders.filter(
    (o) => o.status === 'en_attente' || o.status === 'payee'
  ).length;
  const inDeliveryCount = orders.filter((o) => o.status === 'expediee').length;
  const completedCount = orders.filter((o) => o.status === 'livree').length;
  const activeOrders = pendingCount + inDeliveryCount;
  const activeRequests = bridge.getActiveRequestsCount();
  const onlineClients = bridge.getOnlineClients();

  const loadScore = pendingCount + activeRequests;
  const estimatedWaitMin = loadScore === 0 ? 0 : Math.min(45, loadScore * 7);

  let demandLevel: LiveDemandSnapshot['demandLevel'] = 'calme';
  let demandLabel = 'Calme';
  if (loadScore >= 5) {
    demandLevel = 'forte';
    demandLabel = 'Forte';
  } else if (loadScore >= 2) {
    demandLevel = 'moderee';
    demandLabel = 'Modérée';
  }

  const snapshot: LiveDemandSnapshot = {
    activeOrders,
    pendingCount,
    inDeliveryCount,
    completedCount,
    estimatedWaitMin,
    demandLevel,
    demandLabel,
    onlineClients,
    activeRequests,
    wsActive: Boolean(globalHub.__fatslyWsBridge),
    updatedAt: new Date().toISOString(),
  };

  bridge.setLastSnapshot(snapshot);
  return snapshot;
}

export function emitRealtimeEvent(params: {
  orders: Order[];
  type: LiveDemandNotification['type'];
  message: string;
  orderId?: string;
  trackingCode?: string;
  status?: string;
}) {
  const bridge = getRealtimeBridge();
  const demand = computeDemandSnapshot(params.orders);
  const notification: LiveDemandNotification = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: params.type,
    message: params.message,
    orderId: params.orderId,
    trackingCode: params.trackingCode,
    status: params.status,
    createdAt: new Date().toISOString(),
  };
  bridge.pushNotification(notification);
  bridge.broadcast({
    type: params.type,
    demand,
    notification,
    orderId: params.orderId,
    trackingCode: params.trackingCode,
    status: params.status,
  });
  return { demand, notification };
}
