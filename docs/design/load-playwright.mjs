import { createRequire } from "node:module";
import { delimiter, dirname, join, sep } from "node:path";

const require = createRequire(import.meta.url);

// `npx -p playwright-core` adds that install's node_modules/.bin to PATH.
// ESM import still resolves from this file, so a bare import does not see it.
export function loadPlaywrightCore() {
  try {
    return require("playwright-core");
  } catch {
    // not installed next to the repo
  }
  for (const entry of (process.env.PATH || "").split(delimiter)) {
    if (!entry.endsWith(`${sep}node_modules${sep}.bin`)) continue;
    try {
      return require(join(dirname(entry), "playwright-core"));
    } catch {
      // this PATH entry is not the playwright-core install
    }
  }
  throw new Error(
    "playwright-core is not installed. From the repo root: npx -y -p playwright-core node docs/design/tokens/render.mjs",
  );
}
