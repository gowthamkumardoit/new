"use client";

/**
 * Dhan Live Market Feed — WebSocket client
 *
 * Connects to wss://api-feed.dhan.co with user's credentials.
 * Subscribes to instruments and dispatches real-time price updates.
 *
 * Binary response format (little-endian):
 *   Header (8 bytes): [responseCode(1), msgLen(2), exchangeSeg(1), securityId(4)]
 *   Payload varies by responseCode
 */

export type FeedCallback = (secId: string, data: FeedTick) => void;

export interface FeedTick {
  ltp:       number;
  ltq?:      number;
  volume?:   number;
  avgPrice?: number;
  open?:     number;
  high?:     number;
  low?:      number;
  close?:    number;
  oi?:       number;
  totalBuyQty?:  number;
  totalSellQty?: number;
}

const EXCHANGE_SEGMENTS: Record<number, string> = {
  0: "NSE_EQ", 1: "NSE_FNO", 2: "NSE_CUR",
  3: "BSE_EQ", 4: "BSE_FNO", 5: "BSE_CUR",
  7: "MCX_COM", 8: "IDX_I",
};

// Parse binary response from Dhan feed
function parseHeader(buf: DataView, offset: number) {
  const code       = buf.getUint8(offset);
  const msgLen     = buf.getInt16(offset + 1, true);
  const exSeg      = buf.getUint8(offset + 3);
  const securityId = buf.getInt32(offset + 4, true);
  return { code, msgLen, exSeg, securityId, segment: EXCHANGE_SEGMENTS[exSeg] ?? "UNKNOWN" };
}

function parseTicker(buf: DataView, offset: number): FeedTick {
  return { ltp: buf.getFloat32(offset + 8, true) };
}

function parseQuote(buf: DataView, offset: number): FeedTick {
  return {
    ltp:          buf.getFloat32(offset + 8, true),
    ltq:          buf.getInt16(offset + 12, true),
    avgPrice:     buf.getFloat32(offset + 18, true),
    volume:       buf.getInt32(offset + 22, true),
    totalSellQty: buf.getInt32(offset + 26, true),
    totalBuyQty:  buf.getInt32(offset + 30, true),
    open:         buf.getFloat32(offset + 34, true),
    close:        buf.getFloat32(offset + 38, true),
    high:         buf.getFloat32(offset + 42, true),
    low:          buf.getFloat32(offset + 46, true),
  };
}

function parseFull(buf: DataView, offset: number): FeedTick {
  const quote = parseQuote(buf, offset);
  return {
    ...quote,
    oi: buf.getInt32(offset + 50, true),
  };
}

export class DhanFeed {
  private ws: WebSocket | null = null;
  private callbacks = new Map<string, Set<FeedCallback>>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private subscribedInstruments: { ExchangeSegment: string; SecurityId: string }[] = [];

  constructor(
    private token: string,
    private clientId: string,
  ) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = `wss://api-feed.dhan.co?version=2&token=${this.token}&clientId=${this.clientId}&authType=2`;

      try {
        this.ws = new WebSocket(url);
        this.ws.binaryType = "arraybuffer";

        this.ws.onopen = () => {
          console.log("[DhanFeed] Connected");
          // Re-subscribe if reconnecting
          if (this.subscribedInstruments.length > 0) {
            this.sendSubscribe(this.subscribedInstruments);
          }
          resolve();
        };

        this.ws.onmessage = (event) => {
          if (!(event.data instanceof ArrayBuffer)) return;
          this.handleMessage(event.data);
        };

        this.ws.onclose = () => {
          console.log("[DhanFeed] Disconnected — reconnecting in 5s");
          this.scheduleReconnect();
        };

        this.ws.onerror = (err) => {
          console.error("[DhanFeed] Error:", err);
          reject(err);
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect().catch(() => {});
    }, 5000);
  }

  private handleMessage(buffer: ArrayBuffer) {
    const view = new DataView(buffer);
    let offset = 0;

    while (offset < buffer.byteLength) {
      if (offset + 8 > buffer.byteLength) break;

      const header = parseHeader(view, offset);
      const { code, msgLen, securityId } = header;
      const secIdStr = String(securityId);

      let tick: FeedTick | null = null;

      if (code === 2 && offset + 12 <= buffer.byteLength) {
        // Ticker packet
        tick = parseTicker(view, offset);
      } else if (code === 4 && offset + 50 <= buffer.byteLength) {
        // Quote packet
        tick = parseQuote(view, offset);
      } else if ((code === 8 || code === 7) && offset + 54 <= buffer.byteLength) {
        // Full packet
        tick = parseFull(view, offset);
      }

      if (tick) {
        const listeners = this.callbacks.get(secIdStr);
        if (listeners) {
          listeners.forEach(cb => cb(secIdStr, tick));
        }
      }

      // Move to next packet
      offset += Math.max(8, msgLen > 0 ? msgLen + 3 : 8); // msgLen is payload, +3 for header prefix
      if (msgLen <= 0) break; // safety
    }
  }

  subscribe(instruments: { ExchangeSegment: string; SecurityId: string }[]) {
    // Track for reconnection
    for (const inst of instruments) {
      if (!this.subscribedInstruments.find(i => i.SecurityId === inst.SecurityId && i.ExchangeSegment === inst.ExchangeSegment)) {
        this.subscribedInstruments.push(inst);
      }
    }
    this.sendSubscribe(instruments);
  }

  private sendSubscribe(instruments: { ExchangeSegment: string; SecurityId: string }[]) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    // Send in batches of 100
    for (let i = 0; i < instruments.length; i += 100) {
      const batch = instruments.slice(i, i + 100);
      this.ws.send(JSON.stringify({
        RequestCode: 21, // Subscribe Full (Quote + OI + depth)
        InstrumentCount: batch.length,
        InstrumentList: batch,
      }));
    }
  }

  unsubscribe(instruments: { ExchangeSegment: string; SecurityId: string }[]) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.subscribedInstruments = this.subscribedInstruments.filter(
      si => !instruments.find(i => i.SecurityId === si.SecurityId && i.ExchangeSegment === si.ExchangeSegment)
    );

    for (let i = 0; i < instruments.length; i += 100) {
      const batch = instruments.slice(i, i + 100);
      this.ws.send(JSON.stringify({
        RequestCode: 22, // Unsubscribe
        InstrumentCount: batch.length,
        InstrumentList: batch,
      }));
    }
  }

  onTick(securityId: string, callback: FeedCallback) {
    if (!this.callbacks.has(securityId)) {
      this.callbacks.set(securityId, new Set());
    }
    this.callbacks.get(securityId)!.add(callback);
    return () => { this.callbacks.get(securityId)?.delete(callback); };
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      try { this.ws.send(JSON.stringify({ RequestCode: 12 })); } catch {}
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.clear();
    this.subscribedInstruments = [];
  }

  get isConnected() {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
