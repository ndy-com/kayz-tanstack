import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { root } from "./lib.mjs";

const SLUG_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export function formatTitleFromSlug(slug) {
  return slug
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

export function renameProject(
  { slug, title, description, dryRun = false },
  cwd = root,
) {
  if (slug !== undefined && (!SLUG_PATTERN.test(slug) || slug.length > 64)) {
    throw new Error(
      "Invalid --name slug. Use lowercase letters, digits, and hyphens (e.g. my-app, max 64 chars).",
    );
  }
  const cleanTitle = title?.trim();
  const cleanDescription = description?.trim();
  if (title !== undefined && !cleanTitle) {
    throw new Error("--title cannot be empty.");
  }
  if (description !== undefined && !cleanDescription) {
    throw new Error("--description cannot be empty.");
  }
  if (
    slug === undefined &&
    cleanTitle === undefined &&
    cleanDescription === undefined
  ) {
    return null;
  }

  const starterPath = resolve(cwd, "starter.config.json");
  const pkgPath = resolve(cwd, "package.json");
  const lockPath = resolve(cwd, "package-lock.json");
  const readmePath = resolve(cwd, "README.md");

  const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
  const writeJson = (path, data) =>
    writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

  const starter = readJson(starterPath);
  const nextSlug = slug ?? starter.id;
  const nextTitle =
    cleanTitle ?? (slug ? formatTitleFromSlug(slug) : starter.name);
  const nextDescription = cleanDescription ?? starter.description;

  const summary = {
    id: nextSlug,
    name: nextTitle,
    description: nextDescription,
  };

  if (dryRun) return summary;

  writeJson(starterPath, {
    ...starter,
    id: nextSlug,
    name: nextTitle,
    description: nextDescription,
  });

  if (slug !== undefined && existsSync(pkgPath)) {
    const pkg = readJson(pkgPath);
    pkg.name = nextSlug;
    writeJson(pkgPath, pkg);
  }

  if (slug !== undefined && existsSync(lockPath)) {
    const lock = readJson(lockPath);
    lock.name = nextSlug;
    if (lock.packages?.[""]) lock.packages[""].name = nextSlug;
    writeJson(lockPath, lock);
  }

  if (
    existsSync(readmePath) &&
    (slug !== undefined || cleanTitle !== undefined)
  ) {
    const readme = readFileSync(readmePath, "utf8");
    const updated = readme.startsWith("# ")
      ? readme.replace(/^# .+\n/, `# ${nextTitle}\n`)
      : `# ${nextTitle}\n\n${readme}`;
    writeFileSync(readmePath, updated);
  }

  return summary;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const options = {};
    const args = process.argv.slice(2);
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--dry-run") options.dryRun = true;
      else if (arg === "--name") options.slug = args[++i];
      else if (arg.startsWith("--name=")) options.slug = arg.slice(7);
      else if (arg === "--title") options.title = args[++i];
      else if (arg.startsWith("--title=")) options.title = arg.slice(8);
      else if (arg === "--description") options.description = args[++i];
      else if (arg.startsWith("--description="))
        options.description = arg.slice(14);
      else throw new Error(`Unknown rename argument: ${arg}`);
    }
    const result = renameProject(options);
    if (result) {
      const verb = options.dryRun ? "Would rename" : "Updated";
      console.log(`${verb} project identity -> ${result.name} (${result.id})`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
