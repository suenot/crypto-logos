import { expect, test } from "bun:test"
import { join } from "node:path"
import sharp from "sharp"
import catalog from "../data/flags.json"
import { normalizeSvg } from "./sync-ai"
import { flagKind } from "./sync-flags"

test("flag kinds: ISO countries, Kosovo, regions and groups", () => {
  expect(flagKind("de", true)).toBe("country")
  expect(flagKind("xk", false)).toBe("country")
  expect(flagKind("gb-sct", false)).toBe("region")
  expect(flagKind("eu", false)).toBe("group")
})

test("flag catalog rows are sorted, unique, and backed by square SVGs and 96px WebPs", async () => {
  expect(catalog.length).toBeGreaterThan(250)
  expect(new Set(catalog.map(({ slug }) => slug)).size).toBe(catalog.length)
  expect(catalog).toEqual([...catalog].sort((a, b) => a.name.localeCompare(b.name, "en")))
  for (const code of ["us", "gb", "de", "fr", "es", "it", "pt", "br", "ru", "ua", "cn", "jp", "kr", "in", "tr", "eu"]) {
    expect(catalog.some(({ slug }) => slug === code)).toBe(true)
  }
  for (const row of catalog) {
    expect(row).toEqual({
      slug: expect.stringMatching(/^[a-z]{2,6}(-[a-z0-9]{2,3})?$/),
      name: expect.stringMatching(/\S/),
      kind: expect.stringMatching(/^(country|region|group)$/),
      file: `${row.slug}.svg`,
      sm: `${row.slug}.webp`,
    })
    const svg = await Bun.file(join(import.meta.dir, "..", "icons", "flags", row.file)).text()
    expect(normalizeSvg(svg)).toBe(svg)
    expect(svg).toMatch(/viewBox="0 0 512 512"/)
    const thumbnail = await sharp(join(import.meta.dir, "..", "icons", "sm", "flags", row.sm)).metadata()
    expect([thumbnail.format, thumbnail.width, thumbnail.height]).toEqual(["webp", 96, 96])
  }
})
