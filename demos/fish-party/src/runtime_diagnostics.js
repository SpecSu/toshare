// Loaded before the game module so a startup/graphics failure cannot silently
// leave the HUD over an empty canvas. Nothing is sent to a server.
(() => {
  const state = window.__FP_BOOT = { frames: 0, error: null, stage: '加载脚本',
    frame() { this.frames++; this.stage = '渲染中'; },
    report(error, stage = '运行脚本') {
      if (this.error) return;
      this.error = error?.stack || error?.message || String(error);
      this.stage = stage;
      const show = () => {
        const panel = document.createElement('section'); panel.id = 'runtimeError';
        panel.setAttribute('role', 'alert');
        panel.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:#e6f2f4e8;color:#263a40;font:14px/1.5 system-ui';
        panel.innerHTML = '<div style="max-width:560px;width:100%;padding:24px;background:white;border-radius:20px;box-shadow:0 8px 40px #2342"><h2 style="margin:0 0 8px;font-size:20px">画面加载失败</h2><p>请复制下面的错误信息，便于定位问题。</p><pre style="max-height:42vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 monospace;user-select:text"></pre><div style="display:flex;gap:12px;margin-top:20px"><button data-action="copy">复制错误信息</button><button data-action="reload">重新加载</button></div></div>';
        const build = document.querySelector('meta[name="fp-build"]')?.content || 'unknown';
        const details = `版本：${build}\n地址：${location.href}\n阶段：${this.stage}\n已渲染帧数：${this.frames}\n\n${this.error}`;
        panel.querySelector('pre').textContent = details;
        for (const button of panel.querySelectorAll('button')) button.style.cssText = 'border:1px solid #d4dfe2;background:white;border-radius:10px;padding:10px 14px;font:inherit;cursor:pointer';
        panel.querySelector('[data-action="copy"]').onclick = async (event) => {
          const button = event.currentTarget;
          try { await navigator.clipboard.writeText(details); button.textContent = '已复制'; }
          catch { const selection = window.getSelection(), range = document.createRange(); range.selectNodeContents(panel.querySelector('pre')); selection.removeAllRanges(); selection.addRange(range); }
        };
        panel.querySelector('[data-action="reload"]').onclick = () => {
          const url = new URL(location.href); url.searchParams.set('reload', String(Date.now())); location.replace(url.href);
        };
        document.body.append(panel);
      };
      if (document.body) show(); else document.addEventListener('DOMContentLoaded', show, { once: true });
    },
  };
  window.addEventListener('error', (event) => {
    if (event.error || event.message) state.report(event.error || new Error(event.message));
    else if (event.target?.tagName === 'SCRIPT') state.report(new Error(`脚本加载失败：${event.target.src}`), '加载脚本');
  }, true);
  window.addEventListener('unhandledrejection', (event) => state.report(event.reason));
  document.addEventListener('webglcontextlost', () => state.report(new Error('WebGL 绘图上下文丢失，请重新加载页面。'), '图形渲染'), true);
})();
