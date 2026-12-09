#!/usr/bin/env bash
# Daily off-server backup of Square Marketing (staging k3s, namespace square-marketing).
#
# 1. In the pod: VACUUM INTO a consistent snapshot in /tmp (emptyDir), never a copy of the live WAL database.
# 2. Stream snapshot + /data/uploads over ONE ssh connection (kubectl exec ... tar) to this machine.
# 3. Check the copy (integrity_check, users > 0), then move it to $DEST/YYYYMMDD-HHMM/.
# 4. The pod-side snapshot is removed by a trap, whatever happens.
# 5. Keep the newest $KEEP successful copies (by count, so failed days never delete good backups).
#
# Exits non-zero on any failure. Cron: see crontab -l (logs to $DEST/backup.log).
# Restore: stop the app (kubectl scale deploy/sm --replicas=0), put square-marketing.db and uploads/ back on the
# PVC (remove the old -wal/-shm files), scale back to 1.
set -euo pipefail
umask 027
export PATH=/usr/local/bin:/usr/bin:/bin   # node 24 (node:sqlite) lives in /usr/local/bin

HOST=${SM_BACKUP_HOST:-157.180.46.100}
NS=${SM_BACKUP_NS:-square-marketing}
DEST=${SM_BACKUP_DIR:-/home/shared-projects/db-backups/square-marketing}
KEEP=${SM_BACKUP_KEEP:-14}
STAMP=$(date +%Y%m%d-%H%M)
FINAL="$DEST/$STAMP"
WORK="$DEST/.$STAMP.partial"

log() { echo "$(date '+%F %T') $*" >&2; }
fail() { log "FAILED: $*"; exit 1; }

mkdir -p "$DEST"
chmod o= "$DEST"
[ -e "$FINAL" ] && fail "$FINAL already exists"
rm -rf "$WORK"
mkdir "$WORK"
trap 'rm -rf "$WORK"' EXIT

# Runs inside the pod (busybox sh). stdout is the tar stream only; everything else goes to stderr.
REMOTE='set -eu
SNAP=/tmp/sm-backup.db
rm -f "$SNAP"
trap "rm -f $SNAP" EXIT
node -e "
const { DatabaseSync } = require(\"node:sqlite\");
const db = new DatabaseSync(\"/data/square-marketing.db\");
db.exec(\"PRAGMA busy_timeout = 15000\");
db.exec(\"VACUUM INTO '\''/tmp/sm-backup.db'\''\");
db.close();
" </dev/null 1>&2
tar -cf - --exclude="*.part" -C / tmp/sm-backup.db data/uploads'

log "snapshot + stream from $HOST ($NS)"
ssh -o BatchMode=yes -o ConnectTimeout=30 "$HOST" \
  "sudo -n kubectl -n $NS exec -i deploy/sm -c sm -- sh -s" <<<"$REMOTE" >"$WORK/stream.tar" \
  || fail "remote snapshot/stream"

tar -xf "$WORK/stream.tar" -C "$WORK" || fail "tar extract"
rm -f "$WORK/stream.tar"
[ -s "$WORK/tmp/sm-backup.db" ] || fail "no snapshot in stream"
[ -d "$WORK/data/uploads" ] || fail "no uploads/ in stream"
mkdir "$WORK/out"
mv "$WORK/tmp/sm-backup.db" "$WORK/out/square-marketing.db"
mv "$WORK/data/uploads" "$WORK/out/uploads"

# Prove the copy opens and is sane; write row counts next to it.
node -e '
const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(process.argv[1], { readOnly: true });
const ic = db.prepare("PRAGMA integrity_check").get().integrity_check;
if (ic !== "ok") { console.error("integrity_check:", ic); process.exit(1); }
const out = ["integrity_check ok"];
for (const t of ["users", "projects", "tasks", "posts", "accounts", "templates", "metrics", "media", "api_keys"]) {
  out.push(`${t} ${db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n}`);
}
if (db.prepare("SELECT COUNT(*) AS n FROM users").get().n < 1) { console.error("no users in snapshot"); process.exit(1); }
console.log(out.join("\n"));
' "$WORK/out/square-marketing.db" >"$WORK/out/counts.txt" || fail "snapshot check"

chmod -R o= "$WORK/out"   # the copy holds password and key hashes: team group only
mv "$WORK/out" "$FINAL"
log "ok: $FINAL ($(du -sh "$FINAL" | cut -f1)) $(tr '\n' ' ' <"$FINAL/counts.txt")"

# Retention: keep the newest $KEEP successful copies; only touch dirs named YYYYMMDD-HHMM.
mapfile -t ALL < <(find "$DEST" -mindepth 1 -maxdepth 1 -type d -regextype posix-extended \
  -regex '.*/[0-9]{8}-[0-9]{4}' -printf '%f\n' | sort)
if [ "${#ALL[@]}" -gt "$KEEP" ]; then
  for d in "${ALL[@]:0:${#ALL[@]}-KEEP}"; do
    log "prune $d"
    rm -rf -- "${DEST:?}/$d"
  done
fi
