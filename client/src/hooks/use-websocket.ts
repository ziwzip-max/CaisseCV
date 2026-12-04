import { useEffect, useRef } from "react";
import { queryClient } from "@/lib/queryClient";

const INVALIDATION_MAP: Record<string, string[]> = {
  "transaction:created": ["/api/transactions", "/api/caisse/balance", "/api/stats"],
  "transaction:updated": ["/api/transactions", "/api/caisse/balance", "/api/stats"],
  "transaction:deleted": ["/api/transactions", "/api/caisse/balance", "/api/stats"],
  "transaction:bulk": ["/api/transactions", "/api/caisse/balance", "/api/stats"],
  "colis:created": ["/api/colis"],
  "colis:updated": ["/api/colis"],
  "colis:deleted": ["/api/colis"],
  "colis:etat": ["/api/colis"],
  "colis:bulk": ["/api/colis"],
  "colis:encaissement": ["/api/colis", "/api/colis-encaissements"],
  "caisse:reset": ["/api/caisse/balance", "/api/transactions"],
  "journal:updated": ["/api/journal-depenses"],
  "salary:updated": ["/api/salary-config", "/api/salary-payments"],
  "attendance:updated": ["/api/attendance"],
  "notes:updated": ["/api/daily-notes"],
  "employees:updated": ["/api/employees"],
  "facture:created": ["/api/factures", "/api/stats"],
  "facture:updated": ["/api/factures", "/api/stats"],
  "facture:deleted": ["/api/factures", "/api/stats"],
  "salaire:created": ["/api/salaires", "/api/stats"],
  "salaire:updated": ["/api/salaires", "/api/stats"],
  "salaire:deleted": ["/api/salaires", "/api/stats"],
};

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function connect() {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "backup:restored") return void queryClient.invalidateQueries();
          const keys = INVALIDATION_MAP[data.type];
          if (keys) {
            keys.forEach((key) => {
              queryClient.invalidateQueries({ queryKey: [key] });
            });
          }
        } catch {}
      };

      ws.onclose = () => {
        reconnectTimerRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);
}
