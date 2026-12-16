import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import sharp from "sharp"
import type { FlagLogo } from "../data/catalog"
import { writeAtomic } from "./sync"
import { normalizeSvg, unpackPackage } from "./sync-ai"

// Square flags from flag-icons (MIT), pinned to one release.
export const flagPackage = { name: "flag-icons", version: "7.8.0" } as const
// Unions and organizations; every other non-ISO entry is a region or subdivision.
const groups = new Set(["afu", "arab", "asean", "cefta", "eac", "eu", "nato", "pc", "un"])
// "Unknown": the Worker answers unknown codes with a monogram instead.
const skipped = new Set(["xx"])

interface SourceFlag {
  code: string
  name: string
  iso: boolean
  flag_1x1: string
}

export function flagKind(code: string, iso: boolean): FlagLogo["kind"] {
  if (iso || code === "xk") return "country"
  return groups.has(code) ? "group" : "region"
}

async function syncFlags() {
  const root = resolve(import.meta.dir, "..")
  const temp = await mkdtemp(join(tmpdir(), "sync-flags-"))
  try {
    const pkg = await unpackPackage(flagPackage.name, flagPackage.version, temp, "flag-icons", process.env.FLAG_TARBALL_DIR)
    const source: SourceFlag[] = await Bun.file(join(pkg, "country.json")).json()
    const flags = []
    for (const { code, name, iso, flag_1x1 } of source) {
      if (skipped.has(code)) continue
      if (!/^[a-z]{2,6}(-[a-z0-9]{2,3})?$/.test(code)) throw new Error(`Unexpected flag code ${code}`)
      if (flag_1x1 !== `flags/1x1/${code}.svg`) throw new Error(`Unexpected square flag path for ${code}`)
      const svg = normalizeSvg(await readFile(join(pkg, flag_1x1), "utf8"))
      const webp = await sharp(Buffer.from(svg))
        .resize(96, 96, { fit: "cover" })
        .webp({ quality: 82 })
        .toBuffer()
      const row: FlagLogo = { slug: code, name, kind: flagKind(code, iso), file: `${code}.svg`, sm: `${code}.webp` }
      flags.push({ row, svg, webp })
    }
    flags.sort(({ row: a }, { row: b }) => a.name.localeCompare(b.name, "en"))
    for (const { row, svg, webp } of flags) {
      await writeAtomic(join(root, "icons", "flags", row.file), svg)
      await writeAtomic(join(root, "icons", "sm", "flags", row.sm), webp)
    }
    await writeAtomic(join(root, "sources", "flags", "LICENSE"), await readFile(join(pkg, "LICENSE")))
    const rows = flags.map(({ row }) => `  ${JSON.stringify(row)}`)
    await writeAtomic(join(root, "data", "flags.json"), `[\n${rows.join(",\n")}\n]\n`)
    const countries = flags.filter(({ row }) => row.kind === "country").length
    console.log(`Flags: ${flags.length} SVGs and ${flags.length} WebPs (${countries} countries).`)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

if (import.meta.main) await syncFlags()
