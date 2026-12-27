import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // Next resolves this marker itself; Node cannot. See the stub for why an
      // empty module is the right answer here.
      "server-only": path.resolve(__dirname, "test/stubs/server-only.ts"),
      // The alias Next's own bundler applies in the App Router. The package's
      // default entry is the Pages Router one, which renders nothing on the
      // server until its loaders are preloaded, so a lazy figure would come out
      // empty here and full on the site.
      "next/dynamic": "next/dist/shared/lib/app-dynamic.js",
    },
  },
  test: {
    // `.claude/worktrees/*` holds whole checkouts of this repo for agent
    // sessions, and Vitest's default include walks the entire tree — so a run
    // here would collect a second copy of every suite plus whatever another
    // session is halfway through writing. Spread the defaults rather than
    // replacing them: node_modules and dist still need to be excluded.
    exclude: [...configDefaults.exclude, "**/.claude/**"],
  },
});
