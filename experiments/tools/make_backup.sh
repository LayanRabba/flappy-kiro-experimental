#!/usr/bin/env bash
# Builds and verifies the portable ZIP backup of the experimental Flappy Kiro. Never pushes or publishes anything.
#   bash experiments/tools/make_backup.sh
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUTDIR="${BACKUP_DIR:-/home/participant/backups}"
TS="$(date +%Y%m%d-%H%M)"
NAME="flappy-kiro-experimental-backup-$TS"
cd "$REPO"

echo "== 1. working tree must be committed"
[ -z "$(git status --porcelain)" ] || { echo "FAIL: uncommitted changes"; git status --short | head; exit 1; }
HEAD_SHORT="$(git rev-parse --short HEAD)"

echo "== 2. secret and identifier scan (tracked text files, then full history)"
# Patterns: AWS keys, private keys, tokens, 12-digit account ids, ARNs with an account id, instance ids,
# and the identifiers of the real deployment (account, bucket, distribution).
KNOWN_IDS='7143''80237718|sitebucket''397a1860|E2030TV2''CTN9MB'
PATTERN='AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|aws_secret_access_key|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[bp]-[A-Za-z0-9-]{10,}|(^|[^0-9])[0-9]{12}([^0-9]|$)|arn:aws:[a-z0-9-]*:[a-z0-9-]*:[0-9]{12}|i-0[0-9a-f]{8,}|'"$KNOWN_IDS"'|(password|passwd|secret|api[_-]?key)["'"'"' ]*[:=]["'"'"' ]*[A-Za-z0-9/+]{8,}'
HITS=0
while IFS= read -r f; do
  case "$f" in *.png|*.wav|*.zip|infra/package-lock.json|experiments/tools/make_backup.sh) continue;; esac # the scanner holds its own patterns
  if grep -InEq "$PATTERN" "$f" 2>/dev/null; then echo "HIT in $f:"; grep -InE "$PATTERN" "$f" | cut -c1-160 | head -3; HITS=$((HITS+1)); fi
done < <(git ls-files)
HIST="$(git log --all -p --no-color -- . ':(exclude)*.png' ':(exclude)*.wav' ':(exclude)infra/package-lock.json' ':(exclude)experiments/tools/make_backup.sh' | grep -nE "$PATTERN" | grep -v 'tasks.meta.json' | cut -c1-160 | head -5 || true)"
if [ -n "$HIST" ]; then echo "HISTORY HITS:"; echo "$HIST"; HITS=$((HITS+1)); fi
FORBIDDEN="$(git ls-files | grep -E '(^|/)(\.env|.*\.pem|.*\.key|credentials|\.aws/|node_modules/|cdk\.out/|\.playwright-mcp/)' || true)"
[ -z "$FORBIDDEN" ] || { echo "FAIL: forbidden tracked files:"; echo "$FORBIDDEN"; HITS=$((HITS+1)); }
[ "$HITS" -eq 0 ] || { echo "FAIL: $HITS scan problem(s); fix before packaging"; exit 1; }
echo "scan clean"
if grep -rq 'cloudfront\.net' README.md; then echo "note: README.md names the public (temporary) CloudFront URL of the original deployment"; fi

echo "== 3. stage"
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE" "${CHECK:-}"' EXIT
mkdir -p "$STAGE/$NAME/project"
tar --exclude=node_modules --exclude=cdk.out --exclude=.playwright-mcp --exclude=__pycache__ --exclude='*.pyc' -cf - . | tar -xf - -C "$STAGE/$NAME/project"
git bundle create "$STAGE/$NAME/flappy-kiro-experimental.bundle" --all >/dev/null 2>&1
git bundle verify "$STAGE/$NAME/flappy-kiro-experimental.bundle" >/dev/null 2>&1

cat > "$STAGE/$NAME/BACKUP-INFO.md" <<INFO
# Flappy Kiro experimental backup $TS

- Git HEAD: $HEAD_SHORT on branch $(git rev-parse --abbrev-ref HEAD) (no remote configured, never published)
- project/: full working tree including .git (complete history), app/, tests/, infra/ (CDK code), .kiro/ (specs, steering, hooks, skills, agents), experiments/ (generated sprites, audio, previews, reports, tools), README.md, EXPERIMENTS.md
- flappy-kiro-experimental.bundle: git bundle of every ref. Restore with: git clone flappy-kiro-experimental.bundle flappy-kiro-restored
- SHA256SUMS: checksums of every file in this archive except itself
- RESTORE-WINDOWS.md: step-by-step restore on Windows
- Excluded on purpose: node_modules (run npm ci in infra/ if needed), cdk.out, .playwright-mcp, caches, credentials (none exist in the repo; the secret scan passed)
INFO

cat > "$STAGE/$NAME/RESTORE-WINDOWS.md" <<'WIN'
# Restore on Windows 10 or 11

You need: Git for Windows (https://git-scm.com), Node.js 18 or newer (https://nodejs.org), and Python 3 (https://python.org). A modern browser (Chrome or Edge) is enough to play.

1. Copy the ZIP somewhere short, for example `C:\flappy`. Right-click, Extract All, or in PowerShell:
   ```powershell
   cd C:\flappy
   Expand-Archive -Path .\flappy-kiro-experimental-backup-*.zip -DestinationPath .
   cd .\flappy-kiro-experimental-backup-*
   ```
2. Check the files are intact (optional). In PowerShell, from the extracted folder:
   ```powershell
   Get-Content SHA256SUMS | ForEach-Object {
     $hash, $path = $_ -split '\s+', 2
     $path = $path.TrimStart('*')
     $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLower()
     if ($actual -ne $hash) { "MISMATCH: $path" }
   }
   ```
   No output means every file matches. The ZIP's own SHA-256 is in the `.zip.sha256` file next to it: `Get-FileHash .\flappy-kiro-experimental-backup-*.zip`.
3. The project is in `project\` and already contains its Git history. To get a fresh clone from the bundle instead:
   ```powershell
   git clone flappy-kiro-experimental.bundle flappy-kiro-restored
   ```
4. Run the tests (no installs needed):
   ```powershell
   cd project
   node --test
   ```
   All tests should pass (122 at the time of writing).
5. Play the game. Run this in `project`, then open http://127.0.0.1:8083/app/index.html in your browser:
   ```powershell
   python -m http.server 8083 --bind 127.0.0.1
   ```
   The showcase page is at http://127.0.0.1:8083/experiments/showcase.html and the analytics dashboard at http://127.0.0.1:8083/app/dashboard.html.
   Optional leaderboard backend, in a second window: `node experiments\tools\mock-leaderboard-server.js 8082`, then open the game with `?lb=http://127.0.0.1:8082`.
6. Line endings: if Git on Windows reports every file as modified, run `git config core.autocrlf false` inside `project` and `git checkout -- .`.
7. To deploy the original AWS site from `project\infra` you would need your own AWS account and credentials; none are included. See README.md. Do not run it unless you intend to.

Sound starts after the first key press or click, because browsers block audio before a gesture.
WIN
(cd "$STAGE/$NAME" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)

echo "== 4. zip"
mkdir -p "$OUTDIR"
OUT="$OUTDIR/$NAME.zip"
(cd "$STAGE" && zip -qr -X "$OUT" "$NAME")
(cd "$OUTDIR" && sha256sum "$NAME.zip" > "$NAME.zip.sha256")

echo "== 5. verify integrity and restore"
unzip -tq "$OUT"
CHECK="$(mktemp -d)"
unzip -q "$OUT" -d "$CHECK"
(cd "$CHECK/$NAME" && sha256sum -c --quiet SHA256SUMS && echo "file checksums OK")
(cd "$CHECK/$NAME/project" && git fsck --no-progress >/dev/null 2>&1 && echo "restored .git fsck OK" && [ -z "$(git status --porcelain)" ] && echo "restored tree clean")
RESTORED_HEAD="$(cd "$CHECK/$NAME/project" && git rev-parse --short HEAD)"
git clone -q "$CHECK/$NAME/flappy-kiro-experimental.bundle" "$CHECK/clone" 2>/dev/null
CLONE_HEAD="$(cd "$CHECK/clone" && git rev-parse --short HEAD)"
echo "HEAD original=$HEAD_SHORT restored=$RESTORED_HEAD bundle-clone=$CLONE_HEAD"
[ "$HEAD_SHORT" = "$RESTORED_HEAD" ] && [ "$HEAD_SHORT" = "$CLONE_HEAD" ] || { echo "FAIL: HEAD mismatch"; exit 1; }
(cd "$CHECK/$NAME/project" && node --test 2>&1 | grep -E "^ℹ (tests|pass|fail)")
if unzip -l "$OUT" | grep -E 'node_modules/|cdk\.out/|\.playwright-mcp|\.env$|\.pem$' >/dev/null; then echo "FAIL: forbidden entries in zip"; exit 1; fi
echo "no forbidden entries in zip"
echo "ZIP:    $OUT"
echo "SIZE:   $(du -h "$OUT" | cut -f1) ($(unzip -l "$OUT" | tail -1 | awk '{print $2}') files)"
echo "SHA256: $(cut -d' ' -f1 "$OUTDIR/$NAME.zip.sha256")"
