import { once } from "node:events";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { chromium } from "playwright";
import { isArtMeasurement } from "../../packages/client/src/art-metrics.ts";
import type {} from "../../packages/client/src/art.ts";

const DIST = path.resolve("packages/client/dist");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};
const viewport = { width: 1280, height: 720 };
const screenshotPath = "artifacts/art-shader.png";
const measurementPath = "artifacts/art-shader.json";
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
  await rm(measurementPath, { force: true });
  await once(server.listen(0, "127.0.0.1"), "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No static server port");

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1.25 });
    const pageError = page.waitForEvent("pageerror", { timeout: 0 }).then((error) => { throw error; });
    const measure = async () => {
      const response = await page.goto(`http://127.0.0.1:${address.port}/art.html`);
      if (!response?.ok()) throw new Error(`Could not load /art.html (HTTP ${response?.status()})`);
      await page.waitForSelector('body[data-art="done"]', { state: "attached", timeout: 30_000 });
    };
    await Promise.race([pageError, measure()]);
    const { measurement, dpr } = await page.evaluate(() => ({
      measurement: window.__nhkArt,
      dpr: window.devicePixelRatio,
    }));
    if (!isArtMeasurement(measurement)) throw new Error("Missing or invalid window.__nhkArt measurement");
    const artifact = {
      ...measurement,
      browserVersion: browser.version(),
      platform: process.platform,
      viewport,
      dpr,
      measuredAt: new Date().toISOString(),
    };
    await mkdir("artifacts", { recursive: true });
    await page.screenshot({ path: screenshotPath, fullPage: true, timeout: 30_000 });
    await writeFile(measurementPath, `${JSON.stringify(artifact, null, 2)}\n`);
    console.log(`G0-ART-SHADER: ${artifact.framesChecked} frames · drift ${artifact.maxPivotDriftPx} px · contrast ${artifact.telegraphContrast.toFixed(3)}:1`);
    console.log(`artifacts: ${screenshotPath}, ${measurementPath}`);
  } finally {
    await browser.close();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
