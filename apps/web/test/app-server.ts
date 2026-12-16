import { createServer, type IncomingMessage } from "node:http";
import { NextRequest } from "next/server";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
type RouteModule = Record<string, Handler | undefined>;

const modules = import.meta.glob<RouteModule>("../src/app/api/**/route.ts");

// Static segments are tried before dynamic ones, as Next.js does.
const routes = Object.entries(modules)
  .map(([file, load]) => ({ parts: file.replace("../src/app/", "").split("/").slice(0, -1), load }))
  .sort((a, b) => score(a.parts).localeCompare(score(b.parts)));

function score(parts: string[]) {
  return parts.map((part) => (part.startsWith("[") ? "1" : "0")).join("");
}

function match(pathname: string) {
  const segments = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  for (const route of routes) {
    if (route.parts.length !== segments.length) continue;
    const params: Record<string, string> = {};
    const matches = route.parts.every((part, index) => {
      if (!part.startsWith("[")) return part === segments[index];
      params[part.slice(1, -1)] = segments[index]!;
      return true;
    });
    if (matches) return { load: route.load, params };
  }
  return null;
}

async function readBody(message: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of message) chunks.push(chunk as Buffer);
  return chunks.length ? Buffer.concat(chunks).toString("utf8") : undefined;
}

/** Serves the API route files over HTTP, so tests can exercise them without building Next.js. */
export async function startAppServer() {
  const server = createServer(async (message, reply) => {
    try {
      const url = new URL(message.url ?? "/", "http://localhost");
      const found = match(url.pathname);
      const handler = found ? (await found.load())[message.method ?? "GET"] : undefined;
      if (!found || !handler) {
        reply.writeHead(found ? 405 : 404).end();
        return;
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(message.headers)) {
        for (const item of Array.isArray(value) ? value : [value]) if (item !== undefined) headers.append(name, item);
      }
      const body = message.method === "GET" || message.method === "HEAD" ? undefined : await readBody(message);
      const response = await handler(new NextRequest(url, { method: message.method, headers, body }), {
        params: Promise.resolve(found.params),
      });
      response.headers.forEach((value, name) => {
        if (name !== "set-cookie") reply.setHeader(name, value);
      });
      const cookies = response.headers.getSetCookie();
      if (cookies.length) reply.setHeader("set-cookie", cookies);
      reply.writeHead(response.status).end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error(error);
      reply.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    getHttpServer: () => server,
    close: () => new Promise<void>((resolve) => void server.close(() => resolve())),
  };
}

export type AppServer = Awaited<ReturnType<typeof startAppServer>>;
