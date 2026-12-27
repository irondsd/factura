import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// A page ships the client code of what it draws, and nothing else.
//
// Next gives a route the client code of every Client Component its server
// modules can *reach*, drawn or not, and a dynamic `import()` made by a server
// module does not change that. The manifest reaches every figure on the site, so
// without the two rules below one page's calculator is downloaded by every
// article, and a route that merely lists articles gets them all as well. That
// was the state of things in December 2026: each page carried 89 KB (gzipped)
// of maps and calculators it did not draw.
//
// 1. A Client Component the manifest reaches is a lazy boundary: a module whose
//    only job is `dynamic(() => import("./XImpl"))`. `MapaCaba.tsx` is one.
// 2. Only the routes that render a body reach the manifest.
//
// Checked by reading the source, so it needs no build. Type-only imports are
// ignored: they are gone before the bundler sees them.

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const MANIFEST = "src/content-system/components/manifest.tsx";

/** Client Components loaded eagerly on purpose. Each is on most articles, or
 * smaller than the request that would fetch it. */
const EAGER = new Set([
  // Beside every heading of every article.
  "src/components/article/HeadingLink.tsx",
  // A link with a click handler.
  "src/components/energia/EnlaceAtlas.tsx",
  // In the site's navigation, so every page has it already.
  "src/components/ui/SegmentedControl.tsx",
]);

/** What a lazy boundary may import. Everything else belongs in its `Impl`. */
const BOUNDARY_IMPORTS = new Set(["react", "next/dynamic"]);

/** The routes that render an article's body. */
const ARTICLE_ROUTES = [
  "src/app/(site)/[lang]/energia/(paginas)/[...slug]/page.tsx",
  "src/app/(site)/[lang]/estadisticas/[...slug]/page.tsx",
  "src/app/(site)/[lang]/guias/[slug]/page.tsx",
  "src/app/(site)/[lang]/investigaciones/[...slug]/page.tsx",
  "src/app/(site)/[lang]/noticias/[slug]/page.tsx",
  "src/app/(site)/[lang]/proveedores/[slug]/page.tsx",
];

type Module = { client: boolean; imports: string[]; dynamic: string[] };

const modules = new Map<string, Module>();

function read(file: string): Module {
  const known = modules.get(file);
  if (known) return known;
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(path.join(ROOT, file), "utf8"),
    ts.ScriptTarget.Latest,
    false,
    file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const first = source.statements[0];
  const parsed: Module = {
    client:
      first !== undefined &&
      ts.isExpressionStatement(first) &&
      ts.isStringLiteral(first.expression) &&
      first.expression.text === "use client",
    imports: [],
    dynamic: [],
  };

  for (const statement of source.statements) {
    if (
      (ts.isImportDeclaration(statement) && !importsOnlyTypes(statement)) ||
      (ts.isExportDeclaration(statement) && !exportsOnlyTypes(statement))
    ) {
      const from = statement.moduleSpecifier;
      if (from && ts.isStringLiteral(from)) parsed.imports.push(from.text);
    }
  }
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      parsed.dynamic.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  modules.set(file, parsed);
  return parsed;
}

function importsOnlyTypes({ importClause }: ts.ImportDeclaration): boolean {
  if (!importClause) return false;
  if (importClause.isTypeOnly) return true;
  const named = importClause.namedBindings;
  return (
    !importClause.name &&
    named !== undefined &&
    ts.isNamedImports(named) &&
    named.elements.length > 0 &&
    named.elements.every((element) => element.isTypeOnly)
  );
}

function exportsOnlyTypes({
  isTypeOnly,
  exportClause,
}: ts.ExportDeclaration): boolean {
  return (
    isTypeOnly ||
    (exportClause !== undefined &&
      ts.isNamedExports(exportClause) &&
      exportClause.elements.length > 0 &&
      exportClause.elements.every((element) => element.isTypeOnly))
  );
}

/** The source file a specifier names, or null for a package, JSON or CSS. */
function resolve(from: string, specifier: string): string | null {
  const base = specifier.startsWith("@/")
    ? path.join(SRC, specifier.slice(2))
    : specifier.startsWith(".")
      ? path.resolve(ROOT, path.dirname(from), specifier)
      : null;
  if (!base) return null;
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    if (/\.tsx?$/.test(candidate) && fs.existsSync(candidate)) {
      return path.relative(ROOT, candidate);
    }
  }
  return null;
}

/** Every module the bundler reaches from `entry` on the server side, mapped to
 * the module that imported it. Stops at a Client Component: what lies past one
 * is that component's own chunk. */
function serverGraph(entry: string): Map<string, string | null> {
  const from = new Map<string, string | null>([[entry, null]]);
  const queue = [entry];
  for (let file = queue.pop(); file; file = queue.pop()) {
    const { client, imports, dynamic } = read(file);
    if (client) continue;
    for (const specifier of [...imports, ...dynamic]) {
      const target = resolve(file, specifier);
      if (!target || from.has(target)) continue;
      from.set(target, file);
      queue.push(target);
    }
  }
  return from;
}

function chain(graph: Map<string, string | null>, file: string): string {
  const steps = [file];
  for (let at = graph.get(file); at; at = graph.get(at)) steps.unshift(at);
  return steps.join(" → ");
}

function pagesIn(dir: string): string[] {
  return fs
    .readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap((entry) => {
      const file = `${dir}/${entry.name}`;
      if (entry.isDirectory()) return pagesIn(file);
      return /^(page|layout)\.tsx$/.test(entry.name) ? [file] : [];
    });
}

const manifestClients = [...serverGraph(MANIFEST).keys()].filter(
  (file) => read(file).client,
);

describe("figures load only where they are drawn", () => {
  it("finds the client components to check", () => {
    // Guards the guard: a graph that stopped resolving would pass everything.
    expect(manifestClients).toContain("src/components/maps/MapaCaba.tsx");
    expect(manifestClients).toContain(
      "src/components/estadisticas/IpcChartBody.tsx",
    );
  });

  it("reaches every figure through a lazy boundary", () => {
    // A failure here means a figure's code would be downloaded by every
    // article. Move the component to `XImpl.tsx` and leave `X.tsx` as the
    // `dynamic()` boundary.
    const eager = manifestClients
      .filter((file) => !EAGER.has(file))
      .flatMap((file) => {
        const extra = read(file).imports.filter(
          (specifier) => !BOUNDARY_IMPORTS.has(specifier),
        );
        const lazy = read(file).dynamic.length > 0;
        if (lazy && extra.length === 0) return [];
        return [`${file} imports ${extra.join(", ") || "nothing lazily"}`];
      });
    expect(eager).toEqual([]);
  });

  it("keeps the manifest out of every route that renders no body", () => {
    const pages = pagesIn("src/app/(site)");
    expect(pages.length).toBeGreaterThan(ARTICLE_ROUTES.length);

    const reaching = pages.flatMap((page) => {
      const graph = serverGraph(page);
      return graph.has(MANIFEST) ? [{ page, graph }] : [];
    });
    expect(
      reaching
        .filter(({ page }) => !ARTICLE_ROUTES.includes(page))
        .map(({ graph }) => chain(graph, MANIFEST)),
    ).toEqual([]);
    expect(reaching.map(({ page }) => page).sort()).toEqual(ARTICLE_ROUTES);
  });
});
