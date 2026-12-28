import { DurableObject } from 'cloudflare:workers';

/*
 * One bell a person. An app of theirs with no address to be called at (app-shell/src/connector/wait.ts) holds a line to it, and
 * it is rung as they say something in tiffin. It keeps nothing and knows nothing: what was said is read in the database, by the
 * one that held the line. The lines are held by the runtime (acceptWebSocket), so a bell nobody rings does not run.
 */
export class Bell extends DurableObject {
  override async fetch(): Promise<Response> {
    const [theirs, ours] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(ours);
    return new Response(null, { status: 101, webSocket: theirs });
  }
  async ring(): Promise<number> {
    const lines = this.ctx.getWebSockets();
    for (const l of lines) try { l.send('!'); } catch { /* It was let go as it rang. */ }
    return lines.length;
  }
  override webSocketClose(line: WebSocket): void { try { line.close(); } catch { /* Closed already. */ } }
}

/** Reached by the app's binding alone. */
export default { fetch: (): Response => new Response('Not found', { status: 404 }) };
