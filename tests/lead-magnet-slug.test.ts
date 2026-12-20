import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RESERVED_SLUGS, leadMagnetSlugError } from "@/lib/newsletter/lead-magnet-slug";

const root = path.resolve(__dirname, "..");

function folders(dir: string): string[] {
  return fs
    .readdirSync(path.join(root, dir), { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
}

describe("RESERVED_SLUGS", () => {
  it("covers every top-level route", () => {
    const appFolders = folders("app").filter((n) => !n.startsWith("("));
    const publicRouteFolders = folders("app/(public)").filter((n) => !n.startsWith("("));
    const publicEntries = fs
      .readdirSync(path.join(root, "public"))
      .filter((n) => !n.startsWith("."));
    const config = fs.readFileSync(path.join(root, "next.config.ts"), "utf8");
    const configSources = [...config.matchAll(/source:\s*['"]\/([^/:'"]+)/g)].map((m) => m[1]);

    expect(configSources.length).toBeGreaterThan(0);
    const expected = [...appFolders, ...publicRouteFolders, ...publicEntries, ...configSources];
    const missing = expected.filter((s) => !RESERVED_SLUGS.has(s));
    expect(missing).toEqual([]);
  });

  it("covers metadata routes and fixed paths", () => {
    for (const s of ["robots.txt", "sitemap.xml", "icon.png", "apple-icon.png", "favicon.ico", "opengraph-image", "twitter-image", "r", "test", "api", "admin", "_next"]) {
      expect(RESERVED_SLUGS.has(s)).toBe(true);
    }
  });
});

describe("leadMagnetSlugError", () => {
  const taken = { otherSlugs: ["old-name", "issue-one"] };

  it("accepts a free, well-formed slug", () => {
    expect(leadMagnetSlugError("get-clients", taken)).toBeNull();
  });

  it("rejects a reserved slug", () => {
    expect(leadMagnetSlugError("austin", taken)).toMatch(/reserved/i);
  });

  it("rejects bad format, including empty", () => {
    for (const s of ["Get Clients", "", "-a", "a-", "a--b", "a_b"]) {
      expect(leadMagnetSlugError(s, taken)).toMatch(/lowercase/i);
    }
  });

  it("rejects a slug already used elsewhere", () => {
    expect(leadMagnetSlugError("old-name", taken)).toMatch(/already used/i);
  });
});
