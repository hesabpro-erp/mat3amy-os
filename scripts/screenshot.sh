#!/usr/bin/env bash
# Capture the docs screenshots with headless Chrome.
# Usage: ./scripts/screenshot.sh [base-url]
set -euo pipefail

BASE="${1:-http://localhost:3000}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/docs/screenshots"
PROFILE="$(mktemp -d)"
CHROME="${CHROME:-google-chrome}"
mkdir -p "$OUT"

shot() { # name width height url
  "$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --force-device-scale-factor=1 --virtual-time-budget=9000 \
    --user-data-dir="$PROFILE" --window-size="$2,$3" \
    --screenshot="$OUT/$1.png" "$4" 2>/dev/null
  echo "saved $OUT/$1.png"
}

shot 01-landing 1440 1180 "$BASE/"
shot 02-login 1440 980 "$BASE/login"
shot 03-dashboard 1440 1000 "$BASE/login/demo/admin"
shot 04-menu 1440 1180 "$BASE/app/menu"
shot 05-qr 1440 1000 "$BASE/app/qr"
shot 06-pos 1440 1000 "$BASE/app/pos"
shot 07-kitchen 1440 1000 "$BASE/app/kitchen"
shot 08-orders 1440 1100 "$BASE/app/orders"
shot 09-tables 1440 1100 "$BASE/app/tables"
shot 10-inventory 1440 1000 "$BASE/app/inventory"
shot 11-delivery 1440 1000 "$BASE/app/delivery"
shot 12-customers 1440 1000 "$BASE/app/customers"
shot 13-reports 1440 1180 "$BASE/app/reports"
shot 14-settings 1440 1000 "$BASE/app/settings"
shot 15-mobile-courier 900 900 "$BASE/login/demo/staff"
shot 16-mobile-customer 900 900 "$BASE/login/demo/customer"
shot 17-menu-public 900 1000 "$BASE/m/menu?table=T7"

rm -rf "$PROFILE"
