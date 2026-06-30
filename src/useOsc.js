import { useCallback, useEffect, useRef, useState } from "react";

// Connects to the bridge over WebSocket and gives you:
//   status:  "connecting" | "open" | "closed"
//   send(address, ...args):  fire an OSC message at Ardour
//   last:    the most recent OSC message Ardour sent back (or null)
// It auto-reconnects so you can restart the bridge without refreshing.
export function useOsc(url = `ws://${location.hostname}:8088`) {
  const [status, setStatus] = useState("connecting");
  const [last, setLast] = useState(null);
  const wsRef = useRef(null);
  const retryRef = useRef(null);

  useEffect(() => {
    let closedByUs = false;

    const connect = () => {
      const ws = new WebSocket(url);
      wsRef.current = ws;
      setStatus("connecting");

      ws.onopen = () => setStatus("open");
      ws.onclose = () => {
        setStatus("closed");
        if (!closedByUs) retryRef.current = setTimeout(connect, 1500);
      };
      ws.onerror = () => ws.close();
      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "osc") setLast(msg);
        } catch {
          /* ignore */
        }
      };
    };

    connect();
    return () => {
      closedByUs = true;
      clearTimeout(retryRef.current);
      wsRef.current?.close();
    };
  }, [url]);

  const send = useCallback((address, ...args) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ address, args }));
    } else {
      console.warn("bridge not connected; dropped", address);
    }
  }, []);

  return { status, send, last };
}
