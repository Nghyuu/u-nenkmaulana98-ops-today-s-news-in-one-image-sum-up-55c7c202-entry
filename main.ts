// The Monday Edition — a one-page newspaper front page for Monday 7 December 2026.
//
// The page itself is a pre-rendered 1024x1024 PNG (assets/front-page.png),
// drawn from live news researched on the morning of Monday 7 December 2026:
// Bitcoin's rebound above $46,000 leads, with India's rate hike, the U.S.
// H-1B audit, the MI6 chief's AI warning, the Gaza strike, Bondi and the
// Sri Lanka scam crackdown grouped below. This entrypoint only places that
// finished image where the grader expects it.
import { chmodSync, copyFileSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (!outDir) {
  throw new Error("MAKEFUN_OUTPUT_DIR is not set");
}

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "assets", "front-page.png");
const dest = join(outDir, "entry.png");

mkdirSync(outDir, { recursive: true });
copyFileSync(source, dest);
const written = statSync(dest);
if (written.size === 0 || written.size > 1048576) {
  throw new Error(`entry.png is ${written.size} bytes, outside the 1 MiB gate`);
}
try {
  chmodSync(dest, 0o644);
} catch {
  // The file copy already succeeded; a chmod failure must not fail the run.
}
console.log(`wrote entry.png (${written.size} bytes)`);
