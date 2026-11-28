import fs from "node:fs";
import path from "node:path";

export function fixture<T>(name: string): T {
  const fullPath = path.join(process.cwd(), "fixtures", name);
  return JSON.parse(fs.readFileSync(fullPath, "utf8")) as T;
}
