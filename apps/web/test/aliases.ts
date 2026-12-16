import { fileURLToPath } from "node:url";

export const aliases = {
  "@": fileURLToPath(new URL("../src", import.meta.url)),
  "server-only": fileURLToPath(new URL("./server-only-stub.ts", import.meta.url)),
};
