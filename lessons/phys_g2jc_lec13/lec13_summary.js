// 第 11 幕：全讲总表 · 五大波现象横向速查（DOM 叠层，自动适配 1920×1080 舞台，支持左下粉笔圈画）
const ROWS = [
  ['波的反射', '否', '不变', '不变', '不变', '$i\'=i$（三线共面、分居法线两侧）', '回声、雷声轰鸣、空房更响'],
  ['波的折射', '否', '不变', '变', '随 $v$ 变', '$\\dfrac{\\sin i}{\\sin r}=\\dfrac{v_1}{v_2}=\\dfrac{\\lambda_1}{\\lambda_2}$（深水快、浅水慢）', '深浅水波折转、跨介质声光偏折'],
  ['波的衍射', '是（特有）', '不变', '不变', '不变', '明显条件：$d \\lesssim \\lambda$（越窄/长越明显）', '隔墙有耳、长波翻山、5G 难穿墙'],
  ['波的干涉', '是（特有）', '不变', '不变', '不变', '同频、恒相位差、同振向；同相 $\\Delta r=k\\lambda$ 加强', '双波源水波条纹、主动降噪耳机'],
  ['多普勒效应', '接收频率', '源不变、收变', '介质不变', '源动 $\\lambda\'$ 变', '$f_{\\text{观}}=\\dfrac{v_{\\text{波}}\\pm v_{\\text{观}}}{v_{\\text{波}}\\mp v_{\\text{源}}}f_0$（近上远下）', '鸣笛音调变化、雷达测速、彩超、红移'],
];

const PITFALLS = [
  '① 垂直入射（$i=0^\\circ$）：传播方向不变，但跨介质后波速 $v$ 与波长 $\\lambda$ 依然改变；折射界面常同时有反射。',
  '② 加强点并非停在波峰：振幅 $A_1+A_2$ 最大但仍上下简谐振动；仅当两波振幅相等时减弱点才始终静止。',
  '③ 多普勒公式不对称：同速度下人靠源（改分子）$\\ne$ 源靠人（改分母）；圆周声源看沿连线径向分速度。',
];

export function lec13SummaryBoard() {
  let api = null;
  let layer = null;

  function texHTML(str) { return api ? api.texHTML(str) : str; }

  function mount({ stage }) {
    layer = document.createElement('div');
    layer.className = 'lec13-layer lec13-summary';
    layer.innerHTML = `
      <div class="lec13-sum-wrap">
        <div class="lec13-sum-head">
          <h2>全讲速查总表：波的叠加 × 惠更斯原理串联五大波现象</h2>
          <span>切开左下「粉笔」可直接在表格上勾画强调</span>
        </div>
        <table class="lec13-sum-table">
          <thead>
            <tr>
              <th>现象</th>
              <th>是否波特有</th>
              <th>频率 $f$</th>
              <th>波速 $v$</th>
              <th>波长 $\\lambda$</th>
              <th>核心判据 / 公式</th>
              <th>典型例子</th>
            </tr>
          </thead>
          <tbody>
            ${ROWS.map((r, i) => `
              <tr class="${i % 2 === 1 ? 'alt' : ''}">
                <td class="col-name">${r[0]}</td>
                <td class="${r[1].startsWith('是') ? 'col-yes' : ''}">${r[1]}</td>
                <td class="${r[2].includes('变') && !r[2].includes('不变') ? 'col-chg' : ''}">${r[2]}</td>
                <td class="${r[3] === '变' ? 'col-chg' : ''}">${r[3]}</td>
                <td class="${r[4].includes('变') && !r[4].includes('不变') ? 'col-chg' : ''}">${r[4]}</td>
                <td class="col-eq">${r[5]}</td>
                <td>${r[6]}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="lec13-sum-pitfalls">
          ${PITFALLS.map(p => `<div class="lec13-sum-tip">${p}</div>`).join('')}
        </div>
      </div>`;
    stage.insertBefore(layer, stage.querySelector('.bd-ink'));
  }

  function attach(a) {
    api = a;
    if (!layer) return;
    layer.querySelectorAll('th, td, .lec13-sum-tip').forEach(el => {
      if (el.textContent.includes('$')) el.innerHTML = texHTML(el.textContent);
    });
  }

  return {
    acts: [{
      name: '全讲总表：五大波现象横向速查',
      hideNotes: true,
      steps: [{
        id: 'sum_show',
        hint: '对照五大波现象总结，按翻页笔结束本讲',
        auto: () => [{ at: 0, call: a => a.done('sum_show') }],
      }],
    }],
    mount,
    attach,
    sim() {},
    render() {
      if (!layer) return;
      layer.classList.add('on');
      const s = Math.min(innerWidth / 1920, innerHeight / 1080);
      const ox = (innerWidth - 1920 * s) / 2, oy = (innerHeight - 1080 * s) / 2;
      layer.style.transform = `translate(${ox}px,${oy}px) scale(${s})`;
    },
    hideLayer() {
      if (layer) layer.classList.remove('on');
    },
    truncate() {},
  };
}
