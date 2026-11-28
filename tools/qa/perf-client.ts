import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { chromium } from "playwright";
import type {} from "../../packages/client/src/perf.ts";

const DIST = path.resolve("packages/client/dist");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
};
const viewport = { width: 1280, height: 720 };
const server = createServer(async (request, response) => {
  const requestPath = (request.url ?? "/").split("?")[0];
  const file = path.resolve(DIST, `.${requestPath === "/" ? "/index.html" : requestPath}`);
  if (file.startsWith(`${DIST}${path.sep}`)) {
    const body = await readFile(file).catch(() => undefined);
    if (body) {
      response.writeHead(200, {
        "content-type": MIME[path.extname(file)] ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      response.end(body);
      return;
    }
  }
  response.writeHead(404).end("not found");
});

try {
  await once(server.listen(0, "127.0.0.1"), "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No static server port");

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1.25 });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    try {
      const response = await page.goto(`http://127.0.0.1:${address.port}/perf.html`);
      if (!response?.ok()) throw new Error(`Could not load /perf.html (HTTP ${response?.status()})`);
      await page.waitForSelector('body[data-perf="done"]', { state: "attached", timeout: 30_000 });
    } catch (error) {
      if (pageErrors.length) throw new Error(pageErrors.join("; "), { cause: error });
      throw error;
    }
    if (pageErrors.length) throw new Error(pageErrors.join("; "));
    const { measurement, dpr } = await page.evaluate(() => ({
      measurement: window.__nhkPerf,
      dpr: window.devicePixelRatio,
    }));
    if (!measurement || typeof measurement.renderer !== "string" || typeof measurement.softwareRenderer !== "boolean") {
      throw new Error("Missing window.__nhkPerf measurement or WebGL renderer metadata");
    }
    const artifact = {
      ...measurement,
      browserVersion: browser.version(),
      platform: process.platform,
      viewport,
      dpr,
      measuredAt: new Date().toISOString(),
    };
    await mkdir("artifacts", { recursive: true });
    await writeFile("artifacts/perf-client.json", `${JSON.stringify(artifact, null, 2)}\n`);
    console.log(`G0-PERF-CLI: ${artifact.fps.toFixed(3)} FPS · 1% low ${artifact.low1Fps.toFixed(3)} FPS · ${artifact.transferBytes} bytes · ${artifact.frames} frames · softwareRenderer=${artifact.softwareRenderer}`);
  } finally {
    await browser.close();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
