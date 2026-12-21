import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RESERVED_SLUGS, leadMagnetSlugError } from "@/lib/newsletter/lead-magnet-slug";

const root = path.resolve(__dirname, "..");

const METADATA_STEMS = ["robots", "sitemap", "icon", "apple-icon", "favicon", "opengraph-image", "twitter-image"];
const SERVED_AS: Record<string, string> = { robots: "robots.txt", sitemap: "sitemap.xml" };

/** Walks app/, descending into (group) folders (they add no path segment).
 *  Returns the top-level URL segments and the metadata route names served. */
function topLevel(dir: string): { segments: string[]; metadata: string[] } {
  const segments: string[] = [];
  const metadata: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (/^\(.+\)$/.test(e.name)) {
        const inner = topLevel(path.join(dir, e.name));
        segments.push(...inner.segments);
        metadata.push(...inner.metadata);
      } else if (!/^[_@[]/.test(e.name)) {
        segments.push(e.name);
      }
    } else {
      const stem = e.name.replace(/\.[^.]+$/, "");
      if (METADATA_STEMS.includes(stem)) {
        const isStatic = /\.(png|ico|jpg|jpeg|gif|svg)$/.test(e.name);
        metadata.push(SERVED_AS[stem] ?? (isStatic ? e.name : stem));
      }
    }
  }
  return { segments, metadata };
}

describe("RESERVED_SLUGS", () => {
  it("covers every top-level route", () => {
    const { segments, metadata } = topLevel(path.join(root, "app"));
    const publicFolders = fs
      .readdirSync(path.join(root, "public"), { withFileTypes: true })
      .filter((e) => !e.name.startsWith(".") && (e.isDirectory() || !e.name.includes(".")))
      .map((e) => e.name);
    const config = fs.readFileSync(path.join(root, "next.config.ts"), "utf8");
    const configSources = [...config.matchAll(/source:\s*['"]\/([^/:'"]+)/g)].map((m) => m[1]);

    expect(configSources.length).toBeGreaterThan(0);
    expect(metadata.length).toBeGreaterThan(0);
    const expected = [...segments, ...metadata, ...publicFolders, ...configSources];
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
    expect(leadMagnetSlugError("attract-clients", taken)).toBeNull();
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
