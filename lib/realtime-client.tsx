'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useStore } from './store-context';
import type { LiveDemandNotification, LiveDemandSnapshot } from './realtime-hub';

interface RealtimeContextValue {
  demand: LiveDemandSnapshot;
  notifications: LiveDemandNotification[];
  unreadCount: number;
  wsConnected: boolean;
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
  markNotificationsRead: () => {},
  sendDemandPing: async () => {},
});

export function useRealtime() {
  return useContext(RealtimeContext);
}

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { refreshProducts } = useStore();
  const [demand, setDemand] = useState<LiveDemandSnapshot>(DEFAULT_DEMAND);
  const [notifications, setNotifications] = useState<LiveDemandNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const refreshProductsRef = useRef(refreshProducts);

  useEffect(() => {
    refreshProductsRef.current = refreshProducts;
  });

  const appendNotificationIdempotent = useCallback((n?: LiveDemandNotification) => {
    if (!n || !n.id || seenIdsRef.current.has(n.id)) return;
    seenIdsRef.current.add(n.id);
    setNotifications((prev) => [n, ...prev].slice(0, 15));
    setUnreadCount((c) => c + 1);
  }, []);

  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;
    let httpPollTimer: number | null = null;
    let attempt = 0;
    let openedOnce = false;
    let serverSupportsWs: boolean | null = null;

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
                for (const n of data.notifications) {
                  appendNotificationIdempotent(n);
                }
              }
            }
          )
          .catch(() => {
            // Ignore transient polling failure
          });
      }, 15000);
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
              for (const n of msg.notifications) {
                seenIdsRef.current.add(n.id);
              }
              setNotifications(msg.notifications);
            }

            if (msg.notification) {
              appendNotificationIdempotent(msg.notification);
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

          if (!openedOnce && serverSupportsWs === false) {
            startHttpFallbackPolling();
            return;
          }

          if (!openedOnce && attempt >= 1) {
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
            for (const n of data.notifications) {
              seenIdsRef.current.add(n.id);
            }
            setNotifications(data.notifications);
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
  }, [appendNotificationIdempotent]);

  const markNotificationsRead = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const sendDemandPing = useCallback(async (label: string, lat?: number, lng?: number) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'demand:request',
          label,
          lat,
          lng,
        })
      );
      return;
    }

    try {
      const res = await fetch('/api/realtime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'demand_request', label, lat, lng }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          demand?: LiveDemandSnapshot;
          notification?: LiveDemandNotification;
        };
        if (data.demand) setDemand(data.demand);
        if (data.notification) appendNotificationIdempotent(data.notification);
      }
    } catch {
      // Ignore network error
    }
  }, [appendNotificationIdempotent]);

  return (
    <RealtimeContext.Provider
      value={{
        demand,
        notifications,
        unreadCount,
        wsConnected,
        markNotificationsRead,
        sendDemandPing,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}
