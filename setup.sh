#!/usr/bin/env bash
# One-command, idempotent local setup for this TanStack Start + PostgreSQL template.
# Validates prerequisites, optionally renames project metadata, preserves existing
# .env.local and Docker volumes, installs pinned dependencies, prepares PostgreSQL,
# applies migrations, and runs doctor.
set -euo pipefail
IFS=$'\n\t'

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd -- "$SCRIPT_DIR"

# Colorized logging only when attached to a terminal and NO_COLOR is unset.
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  C_RESET=$'\033[0m'
  C_BLUE=$'\033[0;34m'
  C_GREEN=$'\033[0;32m'
  C_YELLOW=$'\033[0;33m'
  C_RED=$'\033[0;31m'
else
  C_RESET=""
  C_BLUE=""
  C_GREEN=""
  C_YELLOW=""
  C_RED=""
fi

info() { printf '%s[setup]%s %s\n' "$C_BLUE" "$C_RESET" "$*"; }
ok()   { printf '%s[ok]%s    %s\n' "$C_GREEN" "$C_RESET" "$*"; }
warn() { printf '%s[warn]%s  %s\n' "$C_YELLOW" "$C_RESET" "$*" >&2; }
fail() { printf '%s[error]%s %s\n' "$C_RED" "$C_RESET" "$*" >&2; exit 1; }

on_error() {
  local exit_code="$?"
  local line_no="$1"
  printf '%s[error]%s Setup failed at line %s (exit code %s).\n' \
    "$C_RED" "$C_RESET" "$line_no" "$exit_code" >&2
  printf '%s[info]%s  Existing .env.local settings and PostgreSQL volumes were preserved.\n' \
    "$C_BLUE" "$C_RESET" >&2
  printf '%s[info]%s  Fix the reported issue above, then re-run ./setup.sh safely.\n' \
    "$C_BLUE" "$C_RESET" >&2
  exit "$exit_code"
}
trap 'on_error "$LINENO"' ERR

usage() {
  cat <<'EOF'
Usage: ./setup.sh [options]

One-command idempotent setup for local development:
  1. Validates Node.js (>= 22.12), npm, project files, and Docker/PostgreSQL availability
  2. Optionally renames project identity (--name, --title, --description)
  3. Installs pinned dependencies (`npm ci`) unless `--quick` is used
  4. Generates missing secrets in `.env.local` (preserves existing values)
  5. Starts local PostgreSQL 17 via Docker Compose (skipped when external DATABASE_URL is set)
  6. Applies committed Drizzle migrations and runs `npm run doctor`

Options:
  --name <slug>          Set project slug (updates starter.config.json, package.json, package-lock.json, README.md)
  --title <text>         Set display name in starter.config.json and README.md (defaults to title-cased --name)
  --description <text>   Set project description in starter.config.json
  --dry-run              Check prerequisites and print planned commands without making changes
  --quick                Skip `npm ci` when node_modules already exists (runs predev + doctor)
  --verify               Run `npm run check` (lint, typecheck, unit tests) after setup completes
  -h, --help             Show this help message
EOF
}

dry_run=0
quick=0
verify=0
project_name=""
project_title=""
project_description=""

require_value() {
  local flag="$1"
  local count="$2"
  if [ "$count" -lt 2 ]; then
    fail "Option ${flag} requires a value (run ./setup.sh --help for usage)."
  fi
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --name)
      require_value "$1" "$#"
      project_name="$2"
      shift
      ;;
    --name=*)
      project_name="${1#*=}"
      ;;
    --title)
      require_value "$1" "$#"
      project_title="$2"
      shift
      ;;
    --title=*)
      project_title="${1#*=}"
      ;;
    --description)
      require_value "$1" "$#"
      project_description="$2"
      shift
      ;;
    --description=*)
      project_description="${1#*=}"
      ;;
    --dry-run)
      dry_run=1
      ;;
    --quick)
      quick=1
      ;;
    --verify)
      verify=1
      ;;
    *)
      fail "Unknown argument: $1 (run ./setup.sh --help for usage)."
      ;;
  esac
  shift
done

info "Working directory: $SCRIPT_DIR"

# 1. Validate project root integrity & write access
[ -f package.json ] || fail "package.json not found in $SCRIPT_DIR."
[ -f package-lock.json ] || fail "package-lock.json is missing. Commit or restore the lockfile before running setup."
[ -w "$SCRIPT_DIR" ] || fail "Project directory $SCRIPT_DIR is not writable."

# 2. Validate Node.js >= 22.12 and npm
command -v node >/dev/null 2>&1 || fail "Node.js 22.12+ is required. Install from https://nodejs.org and retry."
command -v npm >/dev/null 2>&1 || fail "npm CLI not found. Ensure Node.js/npm is on your PATH."

node_version="$(node --version)"
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major < 22 || (major === 22 && minor < 12) ? 1 : 0)' \
  || fail "Node.js 22.12+ is required (found ${node_version})."
ok "Node.js ${node_version} and npm $(npm --version) detected."

# 3. Validate optional rename arguments early
rename_args=()
if [ -n "$project_name" ]; then
  rename_args+=(--name "$project_name")
fi
if [ -n "$project_title" ]; then
  rename_args+=(--title "$project_title")
fi
if [ -n "$project_description" ]; then
  rename_args+=(--description "$project_description")
fi

if [ "${#rename_args[@]}" -gt 0 ]; then
  node scripts/rename.mjs "${rename_args[@]}" --dry-run
fi

# 4. Detect whether an external DATABASE_URL is already configured
has_external_db=0
if [ -n "${DATABASE_URL:-}" ]; then
  has_external_db=1
elif [ -f .env.local ] && grep -Eq '^[[:space:]]*DATABASE_URL[[:space:]]*=[[:space:]]*[^#[:space:]]+' .env.local \
  && ! grep -Eq '^[[:space:]]*COMPOSE_PROJECT_NAME[[:space:]]*=' .env.local; then
  has_external_db=1
elif [ -f .env ] && grep -Eq '^[[:space:]]*DATABASE_URL[[:space:]]*=[[:space:]]*[^#[:space:]]+' .env; then
  has_external_db=1
fi

if [ -f .env.local ]; then
  info "Existing .env.local detected — existing credentials and settings will be preserved."
fi

# 5. Validate Docker Compose v2 when managing local PostgreSQL
if [ "$has_external_db" -eq 1 ]; then
  ok "External DATABASE_URL detected; local Docker PostgreSQL is not required."
else
  if ! command -v docker >/dev/null 2>&1; then
    warn "Docker CLI not found. Install Docker Desktop (or supply DATABASE_URL in .env.local for external PostgreSQL)."
    if [ "$dry_run" -eq 0 ]; then
      fail "Cannot start local PostgreSQL without Docker or an external DATABASE_URL."
    fi
  elif ! docker compose version >/dev/null 2>&1; then
    warn "Docker Compose v2 plugin is unavailable."
    if [ "$dry_run" -eq 0 ]; then
      fail "Install Docker Compose v2 (included with Docker Desktop) or supply an external DATABASE_URL."
    fi
  elif ! docker info >/dev/null 2>&1; then
    warn "Docker is installed, but the Docker daemon is not reachable."
    if [ "$dry_run" -eq 0 ]; then
      fail "Start Docker Desktop / Docker daemon, then re-run ./setup.sh (existing data is preserved)."
    fi
  else
    ok "Docker Compose v2 and Docker daemon are ready."
  fi
fi

if [ -f Dockerfile ]; then
  info "Production container build available: Dockerfile (targets: runner, migrator)"
fi

# 6. Build execution plan
steps=()
if [ "${#rename_args[@]}" -gt 0 ]; then
  steps+=("rename")
fi

if [ "$quick" -eq 1 ] && [ -d node_modules ]; then
  steps+=("npm run predev" "npm run doctor")
else
  if [ "$quick" -eq 1 ] && [ ! -d node_modules ]; then
    warn "--quick requested, but node_modules is missing; running full setup instead."
  fi
  steps+=("npm run setup")
fi

if [ "$verify" -eq 1 ]; then
  steps+=("npm run check")
fi

if [ "$dry_run" -eq 1 ]; then
  info "Dry run — no files, packages, or containers were modified."
  for step in "${steps[@]}"; do
    if [ "$step" = "rename" ]; then
      printf '  Would run: node scripts/rename.mjs'
      printf ' %q' "${rename_args[@]}"
      printf '\n'
    else
      printf '  Would run: %s\n' "$step"
    fi
  done
  exit 0
fi

# 7. Execute planned setup steps
for step in "${steps[@]}"; do
  case "$step" in
    "rename")
      info "Updating project metadata..."
      node scripts/rename.mjs "${rename_args[@]}"
      ;;
    "npm run setup")
      info "Running: npm run setup"
      npm run setup
      ;;
    "npm run predev")
      info "Running: npm run predev"
      npm run predev
      ;;
    "npm run doctor")
      info "Running: npm run doctor"
      npm run doctor
      ;;
    "npm run check")
      info "Running: npm run check"
      npm run check
      ;;
  esac
done

ok "Setup complete. Start developing with: npm run dev"
