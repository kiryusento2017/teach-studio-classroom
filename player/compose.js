// 把几段黑板内容按顺序拼成一节课：幕号顺延，手势、画面、步骤回调只交给当前这一段；
// 换段时上一段淡出、下一段淡入；后面每一段开头板书翻新页。
export function compose(parts, { prefixes = [] } = {}) {
  let api = null;
  const offs = [], acts = [];
  parts.forEach((p, i) => {
    offs.push(acts.length);
    p.acts.forEach((a, j) => acts.push({ ...a, name: (prefixes[i] ?? '') + a.name, newNotes: i > 0 && j === 0 }));
  });
  const owner = a => { let k = 0; offs.forEach((o, i) => { if (a >= o) k = i; }); return k; };
  let enter = [];                                              // [{ t, k }]：第 k 段开始的时刻（淡入淡出用）
  const sp = (t, resp = 0.6) => { if (t <= 0) return 0; const w = 2 * Math.PI / resp; return 1 - (1 + w * t) * Math.exp(-w * t); };
  function sub(i) {                                            // 给每一段的 api：幕号换成这一段自己的
    return {
      done: id => api.done(id), say: t => api.say(t), tex: (...x) => api.tex(...x), texHTML: x => api.texHTML(x),
      nextAct: () => { if (api.act + 1 < acts.length) api.goAct(api.act + 1); },
      setHold: v => api.setHold(v), get held() { return api.held; }, view: () => api.view(), flash: (x, y) => api.flash(x, y),
      get stepId() { return api.stepId; }, get T() { return api.T; }, get act() { return api.act - offs[i]; }, get step() { return api.step; },
    };
  }
  const local = (a, k) => a - offs[k];
  return {
    acts, notesX: parts.find(p => p.notesX != null)?.notesX,
    notesFade() { const k = owner(api?.act ?? 0); return parts[k]?.notesFade?.() ?? 1; },
    mount(x) { parts.forEach(p => p.mount?.(x)); },
    attach(x) { api = x; parts.forEach((p, i) => p.attach?.(sub(i))); },
    sim(dt, T) { parts.forEach(p => p.sim?.(dt, T)); },
    render(ctx, T, o) {
      const k = owner(o.a), e = [...enter].reverse().find(q => q.t <= T && q.k === k), f = e ? sp(T - e.t) : 1;
      parts.forEach((p, i) => { if (i !== k) p.hideLayer?.(); });
      if (f < 0.999 && k > 0 && !parts[k - 1].hideLayer) {     // 上一段还在淡出（DOM 题型层不参与 canvas 淡出，避免闪回盖屏）
        ctx.save(); ctx.globalAlpha *= 1 - f; parts[k - 1].render(ctx, T, { ...o, hint: 0, a: offs[k] - 1 - offs[k - 1] }); ctx.restore();
      }
      ctx.save(); ctx.globalAlpha *= f; parts[k].render(ctx, T, { ...o, a: local(o.a, k) }); ctx.restore();
    },
    onStep(a, s, T, fromTruncate) {
      const k = owner(a);
      if (!fromTruncate && s === 0 && T > 0 && k > 0 && !enter.some(q => q.k === k)) enter.push({ t: T, k });
      parts[k].onStep?.(local(a, k), s, T, fromTruncate);
    },
    seek(a) {
      const k = owner(a);
      parts.forEach((p, i) => { if (i !== k) p.hideLayer?.(); });
      api.goAct(a);
    },
    truncate(t) { enter = enter.filter(q => q.t <= t); parts.forEach(p => p.truncate(t)); },
    hit(x, y, T, a, s) { const k = owner(a), h = parts[k].hit?.(x, y, T, local(a, k), s); return h ? { k, h } : null; },
    grab(H, x, y, T) { parts[H.k].grab?.(H.h, x, y, T); },
    drag(H, x, y, T) { parts[H.k].drag?.(H.h, x, y, T); },
    release(H, T) { parts[H.k].release?.(H.h, T); },
    tap(x, y, T, a, s) { const k = owner(a); parts[k].tap?.(x, y, T, local(a, k), s); },
    stroke(path, T, a, s, dur) { const k = owner(a); parts[k].stroke?.(path, T, local(a, k), s, dur); },
    twoFinger(pts, T, a, s) { const k = owner(a); return parts[k].twoFinger?.(pts, T, local(a, k), s); },
    togglePause(T, a, s) { const k = owner(a); return parts[k].togglePause?.(T, local(a, k), s); },
  };
}
