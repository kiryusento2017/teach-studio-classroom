// 片子助手：一页里按时间轴播放的若干段旁白。翻页笔「下一步」跳到下一段的开头。
// lines: [{ at: 秒, text }]，音频文件按顺序编号为 <页id>_<序号>.mp3
export function film(page, lines, ctx, total) {
  let audio = null, cur = -1, muted = () => false, playing = () => true, audioOf = null, durs = {};
  const dur = k => durs[`${page.id}_${k}`] ?? 3;
  const end = total ?? (lines.length ? lines.at(-1).at + dur(lines.length - 1) + 1.5 : 0);
  function idxAt(t) { let k = -1; lines.forEach((l, i) => { if (t >= l.at) k = i; }); return k; }
  return {
    end,
    start(aOf, d, isMuted, isPlaying) { audioOf = aOf; durs = d; muted = isMuted; playing = isPlaying; cur = -1; },
    update(t) {
      if (ctx.still || !audioOf) return;
      const k = idxAt(t);
      if (k !== cur) {
        audio?.pause(); audio = null; cur = k;
        if (k >= 0 && t - lines[k].at < dur(k) && durs[`${page.id}_${k}`] !== undefined) {
          audio = new Audio(audioOf(page, k)); audio.muted = muted();
          audio.currentTime = Math.max(0, t - lines[k].at);
          if (playing()) audio.play().catch(() => {});
        }
      }
    },
    pause(p) { if (!audio) return; p ? audio.pause() : audio.play().catch(() => {}); },
    caption(t) { const k = idxAt(t); return k >= 0 && t - lines[k].at < dur(k) + 0.4 ? lines[k].text : ''; },
    nextAt(t) { const n = lines.find(l => l.at > t + 0.05); return n ? n.at : (t < end - 0.05 ? end : null); },
    prevAt(t) { const ps = lines.filter(l => l.at < t - 1.0); return ps.length ? ps.at(-1).at : (t > 0.5 ? 0 : null); },
    stop() { audio?.pause(); audio = null; },
  };
}
