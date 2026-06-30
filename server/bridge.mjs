// ADHD Vibes — OSC bridge
// Browsers can't speak UDP/OSC, so this tiny process sits in the middle:
//
//   Browser  <--WebSocket :8088-->  bridge  <--OSC/UDP :3819-->  Ardour
//
// Messages from the browser arrive as JSON: { address: "/transport_play", args: [...] }
// and are forwarded verbatim to Ardour. Anything Ardour sends back (feedback) is
// relayed to every connected browser as the same JSON shape.

import osc from "osc";
import { WebSocketServer } from "ws";

const WS_PORT = Number(process.env.WS_PORT ?? 8088);
const ARDOUR_HOST = process.env.ARDOUR_HOST ?? "127.0.0.1";
const ARDOUR_PORT = Number(process.env.ARDOUR_PORT ?? 3819); // Ardour's OSC port
const LOCAL_OSC_PORT = Number(process.env.LOCAL_OSC_PORT ?? 9000);

// --- UDP side: talk to Ardour -------------------------------------------------
const udp = new osc.UDPPort({
  localAddress: "0.0.0.0",
  localPort: LOCAL_OSC_PORT,
  remoteAddress: ARDOUR_HOST,
  remotePort: ARDOUR_PORT,
  metadata: false, // args come through as plain JS values
});

udp.on("ready", () => {
  console.log(`[osc] sending to Ardour at ${ARDOUR_HOST}:${ARDOUR_PORT} (local :${LOCAL_OSC_PORT})`);
  // Ask Ardour to start sending us feedback on this surface.
  // (Harmless if OSC feedback isn't configured; Ardour just ignores it.)
  udp.send({ address: "/set_surface/feedback", args: [8323] });
});

udp.on("error", (err) => console.error("[osc] error:", err.message));

// --- WebSocket side: talk to the browser -------------------------------------
const wss = new WebSocketServer({ port: WS_PORT });
console.log(`[ws]  listening on ws://localhost:${WS_PORT}`);

const broadcast = (obj) => {
  const data = JSON.stringify(obj);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(data);
  }
};

// Relay Ardour -> browsers
udp.on("message", (msg) => {
  broadcast({ type: "osc", address: msg.address, args: msg.args });
});

wss.on("connection", (ws) => {
  console.log("[ws]  browser connected");
  ws.send(JSON.stringify({ type: "hello", ardour: `${ARDOUR_HOST}:${ARDOUR_PORT}` }));

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return console.warn("[ws]  ignoring non-JSON message");
    }
    if (!msg.address) return;
    try {
      udp.send({ address: msg.address, args: msg.args ?? [] });
      console.log(`[osc] -> ${msg.address} ${JSON.stringify(msg.args ?? [])}`);
    } catch (err) {
      console.error("[osc] send failed:", err.message);
    }
  });

  ws.on("close", () => console.log("[ws]  browser disconnected"));
});

udp.open();

process.on("SIGINT", () => {
  console.log("\nshutting down…");
  udp.close();
  wss.close();
  process.exit(0);
});
