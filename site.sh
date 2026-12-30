#!/bin/sh
# One private site per host. Run from a source archive or the repository.
set -eu
umask 077
cd "$(dirname "$0")"
settings=.env.site
usage() {
  printf '%s\n' 'sh site.sh <domain> | init <domain> | start | status | check | backup | restore <backup.sqlite> | stop' >&2
  exit 2
}
case "${1:-}" in
  init|restore) [ "$#" -eq 2 ] || usage ;;
  *) [ "$#" -eq 1 ] || usage ;;
esac
command -v docker >/dev/null || { echo 'Docker with Compose v2 is required.' >&2; exit 1; }
docker compose version >/dev/null
# The same on-disk configuration must be used for all operations.
unset HAMOMO_DOMAIN HAMOMO_OWNER_PASSWORD
case "$1" in
  start|status|stop|check|backup|restore) mode=$1 ;;
  *)
    mode=start
    domain=$1
    if [ "$1" = init ]; then
      mode=init
      domain=$2
    fi
    if ! printf '%s\n' "$domain" | LC_ALL=C grep -Eq '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$' ||
       [ "${#domain}" -gt 253 ] || [ "$(printf '%s' "$domain" | LC_ALL=C tr -cd 'a-z0-9.-')" != "$domain" ]; then
      echo 'Enter a lowercase DNS name without a URL scheme, port or path.' >&2
      exit 2
    fi
    if [ -e "$settings" ]; then
      grep -Fqx "HAMOMO_DOMAIN=$domain" "$settings" || {
        echo 'An existing site uses a different domain. Check .env.site first.' >&2
        exit 1
      }
    else
      # No password appears in command arguments, console output or build layers.
      command -v openssl >/dev/null || { echo 'OpenSSL is required for initial setup.' >&2; exit 1; }
      key=$(openssl rand -hex 24)
      [ "${#key}" -eq 48 ] || exit 1
      ( set -C; printf 'HAMOMO_DOMAIN=%s\nHAMOMO_OWNER_PASSWORD=%s\n' "$domain" "$key" >"$settings" )
      unset key
    fi
    ;;
esac
[ -f "$settings" ] || { echo 'Run sh site.sh with your domain first.' >&2; exit 1; }
chmod 600 "$settings"
compose() {
  docker compose --env-file "$settings" -f compose.site.yml "$@"
}
compose config --quiet
check_site() {
  compose exec -T hamomo node --input-type=module -e '
    import { strict as assert } from "node:assert"
    import { request } from "node:http"
    const host = new URL(process.env.HAMOMO_PUBLIC_ORIGIN).host
    for (const [path, expected] of [["/healthz", 200], ["/", 200], ["/api/missions", 401]]) {
      const {code, text} = await new Promise((resolve,reject)=>{
        request({hostname:"127.0.0.1",port:4100,path,headers:{host},signal:AbortSignal.timeout(5000)},response=>{
          let text = ""
          response.on("data",data=>{text+=data})
          response.on("end",()=>resolve({code:response.statusCode,text}))
        }).on("error",reject).end()
      })
      assert.equal(code,expected)
      if (path === "/") assert.ok(text.includes("id=\"password\"") && !text.includes("hamomo-api"))
    }
    console.log("Owner sign-in is enforced. Open https://" + host + "/ after DNS and certificate issuance.")
  '
}
case "$mode" in
  init) printf '%s\n' 'Private settings prepared. Run sh site.sh restore <backup.sqlite> or sh site.sh start.' ;;
  start)
    compose up --build -d --wait --wait-timeout 150
    check_site
    printf '%s\n' 'Your private owner password is in .env.site on this server. Keep that file private.'
    ;;
  status) compose ps ;;
  stop) compose stop ;;
  check) check_site ;;
  backup)
    mkdir -p site-backups
    file="site-backups/hamomo-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
    temp=$(mktemp site-backups/partial.XXXXXXXX)
    trap 'rm -- "$temp"' EXIT
    compose exec -T hamomo node --input-type=module -e "$(cat tools/site/snapshot.mjs)" backup >"$temp"
    [ "$(head -c 15 "$temp")" = 'SQLite format 3' ]
    ln "$temp" "$file"
    printf 'Private SQLite backup saved to %s\n' "$file"
    ;;
  restore)
    [ -s "$2" ] || { echo 'Supply a trusted, complete SQLite backup file.' >&2; exit 1; }
    [ -z "$(compose ps -q hamomo)" ] || { echo 'Restore needs a new site with an empty volume.' >&2; exit 1; }
    compose run --rm -T --no-deps hamomo node --input-type=module -e "$(cat tools/site/snapshot.mjs)" restore <"$2"
    ;;
esac
