#!/bin/bash
# 课件页截图（开发验证用）：tools/shot.sh <页面相对 classroom 的路径> <输出目录> <步骤...>
# 步骤可写 "2&t=1.5"（冻结在 1.5 秒）。要求 npm run serve 已在跑。
# 无头 Chrome 截完常不退出，用 perl alarm 兜底。
page=$1; out=$2; shift 2
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
mkdir -p "$out"
for s in "$@"; do
  n=$(echo "$s" | tr '&=' '__')
  t=${s#*t=}; [ "$t" = "$s" ] && t=0
  perl -e 'alarm 90; exec @ARGV' "$C" --headless=new --user-data-dir="$(dirname "$0")/../_tmp/chrome" \
    --use-angle=metal --ignore-gpu-blocklist --enable-gpu-rasterization --hide-scrollbars --window-size=1920,1080 --timeout=25000 \
    --screenshot="$out/step_$n.png" "http://localhost:8765/$page?step=${s%%&*}&t=$t" 2>/dev/null
  echo "$out/step_$n.png"
done
