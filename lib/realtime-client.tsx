'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  auth,
  isFirebaseAdminUser,
  markFirebaseNotificationsRead,
  subscribeFirebaseNotifications,
} from './firebase';
import { useStore } from './store-context';
import type { LiveDemandNotification, LiveDemandSnapshot } from './realtime-hub';

interface RealtimeContextValue {
  demand: LiveDemandSnapshot;
  notifications: LiveDemandNotification[];
  unreadCount: number;
  wsConnected: boolean;
  firestoreLive: boolean;
  realtimeLive: boolean;
  markNotificationsRead: () => void;
  sendDemandPing: (label: string, lat?: number, lng?: number) => Promise<void>;
}

const DEFAULT_DEMAND: LiveDemandSnapshot = {
  activeOrders: 0,
  pendingCount: 0,
  inDeliveryCount: 0,
  completedCount: 0,
  estimatedWaitMin: 0,
  demandLevel: 'calme',
  demandLabel: 'Calme',
  onlineClients: 1,
  activeRequests: 0,
  wsActive: false,
  updatedAt: '',
};

const RealtimeContext = createContext<RealtimeContextValue>({
  demand: DEFAULT_DEMAND,
  notifications: [],
  unreadCount: 0,
  wsConnected: false,
  firestoreLive: false,
  realtimeLive: false,
  markNotificationsRead: () => {},
  sendDemandPing: async () => {},
});

export function useRealtime() {
  return useContext(RealtimeContext);
}

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { refreshProducts, user, authProvider } = useStore();
  const [demand, setDemand] = useState<LiveDemandSnapshot>(DEFAULT_DEMAND);
  const [wsNotifications, setWsNotifications] = useState<LiveDemandNotification[]>([]);
  const [fbNotifications, setFbNotifications] = useState<LiveDemandNotification[]>([]);
  const [fbUnreadIds, setFbUnreadIds] = useState<string[]>([]);
  const [wsUnreadCount, setWsUnreadCount] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [firestoreLive, setFirestoreLive] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const refreshProductsRef = useRef(refreshProducts);

  const activeUserId = user?.id || '';
  const activeFbUid =
    authProvider === 'firebase' && auth.currentUser?.emailVerified
      ? auth.currentUser.uid
      : '';

  useEffect(() => {
    refreshProductsRef.current = refreshProducts;
  });

  // Reset all notification state cleanly whenever the signed-in account changes
  useEffect(() => {
    seenIdsRef.current = new Set();
    Promise.resolve().then(() => {
      setWsNotifications([]);
      setFbNotifications([]);
      setFbUnreadIds([]);
      setWsUnreadCount(0);
      if (!activeFbUid) {
        setFirestoreLive(false);
      }
    });
  }, [activeUserId, activeFbUid]);

  // Real-time per-account Firestore notifications stream (works over persistent WebSocket/HTTP2 on Cloudflare)
  useEffect(() => {
    if (!activeFbUid) return;
    const unsub = subscribeFirebaseNotifications(
      activeFbUid,
      (items) => {
        setFbNotifications(
          items.map((it) => ({
            id: it.id,
            type:
              it.type === 'order_created'
                ? 'order:created'
                : it.type === 'order_validated' || it.type === 'order_status'
                  ? 'order:status_updated'
                  : 'catalog:updated',
            message: it.message,
            orderId: it.orderId,
            trackingCode: it.trackingCode,
            createdAt: it.createdAt,
          }))
        );
        setFbUnreadIds(items.filter((it) => !it.read).map((it) => it.id));
      },
      () => {
        setFirestoreLive(true);
      }
    );
    return () => {
      unsub();
    };
  }, [activeFbUid]);

  const appendAdminNotificationIdempotent = useCallback((n?: LiveDemandNotification) => {
    // Never leak another customer's order event into a non-admin account's bell
    if (!n || !n.id) return;
    const isAdmin = isFirebaseAdminUser();
    if ((n.type === 'order:created' || n.type === 'order:status_updated') && !isAdmin) {
      return;
    }
    if (seenIdsRef.current.has(n.id)) return;
    seenIdsRef.current.add(n.id);
    setWsNotifications((prev) => [n, ...prev].slice(0, 15));
    setWsUnreadCount((c) => c + 1);
  }, []);

  // Optional native WebSocket (/api/ws) + live demand snapshot sync
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;
    let httpPollTimer: number | null = null;
    let attempt = 0;
    let openedOnce = false;
    let serverSupportsWs: boolean | null = null;

    const filterVisibleNotifications = (list: LiveDemandNotification[]) => {
      const isAdmin = isFirebaseAdminUser();
      if (isAdmin) return list;
      return list.filter((n) => n.type === 'catalog:updated');
    };

    const startHttpFallbackPolling = () => {
      if (httpPollTimer || closed) return;
      httpPollTimer = window.setInterval(() => {
        if (closed) return;
        fetch('/api/realtime', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .then(
            (
              data: {
                demand?: LiveDemandSnapshot;
                notifications?: LiveDemandNotification[];
              } | null
            ) => {
              if (closed || !data) return;
              if (data.demand) setDemand(data.demand);
              if (Array.isArray(data.notifications)) {
                for (const n of filterVisibleNotifications(data.notifications)) {
                  appendAdminNotificationIdempotent(n);
                }
              }
            }
          )
          .catch(() => {});
      }, 20000);
    };

    const connect = () => {
      if (closed || typeof window === 'undefined') return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/api/ws`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          openedOnce = true;
          attempt = 0;
          setWsConnected(true);
          if (httpPollTimer) {
            window.clearInterval(httpPollTimer);
            httpPollTimer = null;
          }
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data)) as {
              type?: string;
              demand?: LiveDemandSnapshot;
              notification?: LiveDemandNotification;
              notifications?: LiveDemandNotification[];
            };

            if (msg.demand) {
              setDemand(msg.demand);
            }

            if (msg.type === 'sync:init' && Array.isArray(msg.notifications)) {
              const filtered = filterVisibleNotifications(msg.notifications);
              for (const n of filtered) {
                seenIdsRef.current.add(n.id);
              }
              setWsNotifications(filtered);
            }

            if (msg.notification) {
              appendAdminNotificationIdempotent(msg.notification);
            }

            if (msg.type === 'catalog:updated') {
              void refreshProductsRef.current();
            }

            window.dispatchEvent(new CustomEvent('fatsly-realtime-event', { detail: msg }));
          } catch {
            // Ignore non-JSON frame
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          wsRef.current = null;
          if (closed) return;

          if (!openedOnce && (serverSupportsWs === false || attempt >= 1)) {
            startHttpFallbackPolling();
            return;
          }

          const delay = Math.min(15000, 1200 * Math.pow(1.6, attempt));
          attempt += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setWsConnected(false);
        startHttpFallbackPolling();
      }
    };

    fetch('/api/realtime', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            demand?: LiveDemandSnapshot;
            notifications?: LiveDemandNotification[];
          } | null
        ) => {
          if (closed) return;
          if (data?.demand) {
            setDemand(data.demand);
            serverSupportsWs = Boolean(data.demand.wsActive);
          }
          if (Array.isArray(data?.notifications)) {
            const filtered = filterVisibleNotifications(data.notifications);
            for (const n of filtered) {
              seenIdsRef.current.add(n.id);
            }
            setWsNotifications(filtered);
          }
          if (serverSupportsWs === false) {
            startHttpFallbackPolling();
          } else {
            connect();
          }
        }
      )
      .catch(() => {
        if (!closed) connect();
      });

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (httpPollTimer) window.clearInterval(httpPollTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [appendAdminNotificationIdempotent, activeUserId]);

  const markNotificationsRead = useCallback(() => {
    setWsUnreadCount(0);
    if (activeFbUid && fbUnreadIds.length > 0) {
      void markFirebaseNotificationsRead(activeFbUid, fbUnreadIds);
      setFbUnreadIds([]);
    }
  }, [activeFbUid, fbUnreadIds]);

  const sendDemandPing = useCallback(
    async (label: string, lat?: number, lng?: number) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'demand:request', label, lat, lng }));
        return;
      }

      try {
        const res = await fetch('/api/realtime', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'demand_request', label, lat, lng }),
        });
        if (res.ok) {
          const data = (await res.json()) as { demand?: LiveDemandSnapshot };
          if (data.demand) setDemand(data.demand);
        }
      } catch {
        // Ignore network error
      }
    },
    []
  );

  // Merge private Firebase account notifications first, then strictly scoped WS/admin events
  const mergedNotifications = React.useMemo(() => {
    const map = new Map<string, LiveDemandNotification>();
    for (const n of fbNotifications) {
      map.set(n.id, n);
    }
    for (const n of wsNotifications) {
      if (!map.has(n.id)) map.set(n.id, n);
    }
    return Array.from(map.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 15);
  }, [fbNotifications, wsNotifications]);

  const unreadCount = fbUnreadIds.length + wsUnreadCount;
  const realtimeLive = wsConnected || firestoreLive;

  return (
    <RealtimeContext.Provider
      value={{
        demand,
        notifications: mergedNotifications,
        unreadCount,
        wsConnected,
        firestoreLive,
        realtimeLive,
        markNotificationsRead,
        sendDemandPing,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}
