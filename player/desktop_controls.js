// 独立软件的退出入口；浏览器预览不关闭用户的 Chrome。
if (window.self === window.top && !document.querySelector('classroom-desktop-controls')) {
  const host = document.createElement('classroom-desktop-controls');
  host.style.cssText = 'position:fixed;right:18px;top:14px;z-index:2147482900';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>button{font:500 14px -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;min-height:40px;padding:8px 15px;border:1px solid #d9d0c7;border-radius:12px;corner-shape:superellipse(1.71);background:#fffdf9;color:#5e4a47;cursor:pointer}button:disabled{cursor:default;color:#97817c}button:focus-visible{outline:3px solid #b81d2c88;outline-offset:2px}</style><button>退出程序</button>`;
  const button = root.querySelector('button');
  if (window.classroomDesktop?.quit) button.onclick = () => window.classroomDesktop.quit();
  else { button.disabled = true; button.title = '浏览器预览；请在 classroom 软件内使用退出程序'; }
  document.body.appendChild(host);
}
