/**
 * E2E web server: `next dev` for the Playwright run, isolated from any developer `next dev`.
 *
 * Why not plain `npx next dev -p 3300`? Next 16 locks `.next/dev` (experimental.lockDistDir),
 * so a second `next dev` in the same project exits with "Another next dev server is already
 * running" whenever someone has `npm run dev` open. This launcher runs the same dev server
 * programmatically with its own distDir (`.next/e2e`) and its own generated tsconfig, so it
 * never touches the developer's build cache, tsconfig.json or next-env.d.ts (restored on exit).
 *
 * Env (PGLITE_DIR=memory://e2e, DISABLE_RATE_LIMIT=1, HOLD_MINUTES) comes from playwright.config.ts.
 */
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, parse } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.E2E_PORT ?? 3300);
const distDir = ".next/e2e";

process.chdir(root);
process.env.NODE_ENV = "development";

// next-env.d.ts is rewritten by every dev server to point at its distDir: keep the developer's copy.
const nextEnvPath = path.join(root, "next-env.d.ts");
const nextEnvBefore = existsSync(nextEnvPath) ? readFileSync(nextEnvPath, "utf8") : null;
let restored = false;
function restoreNextEnv() {
  if (restored || nextEnvBefore === null) return;
  restored = true;
  try {
    writeFileSync(nextEnvPath, nextEnvBefore);
  } catch {}
}

// A tsconfig of our own, so Next adds `.next/e2e/...` type globs there instead of tsconfig.json.
mkdirSync(path.join(root, distDir), { recursive: true });
const tsconfigPath = `${distDir}/tsconfig.json`;
const baseTs = JSON.parse(readFileSync(path.join(root, "tsconfig.json"), "utf8"));
writeFileSync(
  path.join(root, tsconfigPath),
  JSON.stringify(
    {
      ...baseTs,
      compilerOptions: { ...baseTs.compilerOptions, baseUrl: "../..", paths: { "@/*": ["./src/*"] } },
      include: ["../../next-env.d.ts", "../../src/**/*.ts", "../../src/**/*.tsx", "./types/**/*.ts", "./dev/types/**/*.ts"],
      exclude: ["../../node_modules"],
    },
    null,
    2,
  ),
);

const { default: userConfig } = await import(path.join(root, "next.config.ts"));
const { default: next } = await import("next");

const app = next({
  dev: true,
  dir: root,
  port,
  hostname: "localhost",
  turbopack: true,
  conf: { ...userConfig, distDir, typescript: { ...userConfig.typescript, tsconfigPath } },
});
const handle = app.getRequestHandler();
await app.prepare();
// next-env.d.ts has been rewritten by now; put the developer's version back right away.
restoreNextEnv();

const server = createServer((req, res) => handle(req, res, parse(req.url ?? "/", true)));
server.listen(port, "localhost", () => console.log(`[e2e] Next dev ready on http://localhost:${port} (distDir ${distDir})`));

for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(sig, () => {
    restoreNextEnv();
    server.close();
    app.close?.().catch?.(() => {});
    process.exit(0);
  });
}
process.on("exit", restoreNextEnv);
