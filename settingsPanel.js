const vscode = require('vscode');

let activePanel = null;

function getWebviewHtml(state) {
  const profilesJson = JSON.stringify(state.profiles);
  const initialJson = JSON.stringify(state);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Z-Stack Code Settings</title>
<style>
  :root {
    --bg: var(--vscode-editor-background);
    --fg: var(--vscode-editor-foreground);
    --muted: var(--vscode-descriptionForeground);
    --card: var(--vscode-sideBar-background, rgba(255,255,255,0.03));
    --border: var(--vscode-widget-border, rgba(255,255,255,0.12));
    --accent: var(--vscode-button-background, #0e639c);
    --accent-fg: var(--vscode-button-foreground, #fff);
    --accent-hover: var(--vscode-button-hoverBackground, #1177bb);
    --input-bg: var(--vscode-input-background, rgba(255,255,255,0.06));
    --input-fg: var(--vscode-input-foreground, var(--fg));
  }
  * { box-sizing: border-box; }
  body {
    font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
    font-size: 13px;
    color: var(--fg);
    background: var(--bg);
    margin: 0;
    padding: 24px 28px;
    max-width: 760px;
  }
  h1 {
    font-size: 20px;
    font-weight: 600;
    margin: 0 0 4px 0;
  }
  .subtitle {
    color: var(--muted);
    margin: 0 0 20px 0;
  }
  .section {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 16px 18px;
    margin-bottom: 16px;
  }
  .section-title {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
    margin: 0 0 14px 0;
    font-weight: 600;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 8px 0;
  }
  .row + .row {
    border-top: 1px solid var(--border);
  }
  .label-wrap {
    flex: 1;
  }
  .label {
    font-weight: 500;
    display: block;
  }
  .desc {
    color: var(--muted);
    font-size: 12px;
    margin-top: 2px;
  }
  select, input[type="range"] {
    background: var(--input-bg);
    color: var(--input-fg);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 5px 8px;
    font-size: 13px;
  }
  select {
    min-width: 220px;
  }
  .hue-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 260px;
  }
  input[type="range"] {
    flex: 1;
    padding: 0;
    height: 8px;
    border-radius: 999px;
    background: linear-gradient(to right,
      hsl(0,80%,55%), hsl(60,80%,55%), hsl(120,80%,55%),
      hsl(180,80%,55%), hsl(240,80%,55%), hsl(300,80%,55%), hsl(360,80%,55%));
    appearance: none;
    outline: none;
  }
  .hue-badge {
    min-width: 58px;
    text-align: center;
    font-variant-numeric: tabular-nums;
    padding: 3px 6px;
    border-radius: 4px;
    border: 1px solid var(--border);
    font-size: 12px;
  }
  .swatch-strip {
    display: flex;
    gap: 6px;
    margin-top: 12px;
  }
  .swatch {
    flex: 1;
    height: 36px;
    border-radius: 5px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    border: 1px solid rgba(255,255,255,0.12);
  }
  .btn-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }
  button {
    background: var(--accent);
    color: var(--accent-fg);
    border: none;
    border-radius: 5px;
    padding: 6px 12px;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }
  button:hover {
    background: var(--accent-hover);
  }
  button.secondary {
    background: var(--input-bg);
    color: var(--fg);
    border: 1px solid var(--border);
  }
  input[type="checkbox"] {
    width: 16px;
    height: 16px;
    cursor: pointer;
  }
</style>
</head>
<body>
  <h1>Z-Stack Code</h1>
  <p class="subtitle">Configure Z-stacked scope highlighting, color-wheel contrast, and tier-level folding.</p>

  <div class="section">
    <div class="section-title">General</div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Enable Scope Highlighting</span>
        <span class="desc">Show Z-stacked background cards behind nested code blocks</span>
      </div>
      <input type="checkbox" id="enabled" />
    </div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Show Block Borders</span>
        <span class="desc">Draw subtle left and right vertical borders on each block</span>
      </div>
      <input type="checkbox" id="showBorders" />
    </div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Stagger Right Edge</span>
        <span class="desc">Step outer blocks wider on the right so nested edges don't collide</span>
      </div>
      <input type="checkbox" id="staggerRightEdge" />
    </div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Include Inner Control Flow</span>
        <span class="desc">Highlight nested if / for / closure / switch-case blocks inside functions</span>
      </div>
      <input type="checkbox" id="includeFoldingRanges" />
    </div>
  </div>

  <div class="section">
    <div class="section-title">Color Engine</div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Color Profile</span>
        <span class="desc">How depth colors are derived across nesting tiers</span>
      </div>
      <select id="colorProfile"></select>
    </div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Randomize Base Hue on Launch</span>
        <span class="desc">Pick a new random starting hue on startup and compute all depth contrast colors from it</span>
      </div>
      <input type="checkbox" id="randomizeOnLaunch" />
    </div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Base Hue (Fixed Anchor)</span>
        <span class="desc">Starting angle (0–359°) on the color wheel when not randomized</span>
      </div>
      <div class="hue-wrap">
        <input type="range" id="baseHue" min="0" max="359" />
        <span class="hue-badge" id="hueBadge">205°</span>
      </div>
    </div>
    <div class="row">
      <div class="label-wrap">
        <span class="label">Wheel Direction</span>
        <span class="desc">Which way around the color wheel to interpolate</span>
      </div>
      <select id="wheelDirection">
        <option value="auto">Auto (Profile Default)</option>
        <option value="clockwise">Clockwise</option>
        <option value="counterClockwise">Counter-Clockwise</option>
      </select>
    </div>

    <div class="swatch-strip" id="swatchStrip"></div>
    <div class="btn-row" style="margin-top: 12px;">
      <button id="rerollBtn">Roll Random Seed Now</button>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Tier-Level Code Folding (Shortcut: Option+Shift+\\)</div>
    <div class="btn-row">
      <button class="secondary" data-fold="1">Fold Tier 1</button>
      <button class="secondary" data-fold="2">Fold Tier 2</button>
      <button class="secondary" data-fold="3">Fold Tier 3</button>
      <button class="secondary" data-fold="4">Fold Tier 4</button>
      <button class="secondary" data-fold="-1">Unfold All</button>
    </div>
  </div>

<script>
  const vscode = acquireVsCodeApi();
  const profiles = ${profilesJson};
  let state = ${initialJson};

  const els = {
    enabled: document.getElementById('enabled'),
    showBorders: document.getElementById('showBorders'),
    staggerRightEdge: document.getElementById('staggerRightEdge'),
    includeFoldingRanges: document.getElementById('includeFoldingRanges'),
    colorProfile: document.getElementById('colorProfile'),
    randomizeOnLaunch: document.getElementById('randomizeOnLaunch'),
    baseHue: document.getElementById('baseHue'),
    hueBadge: document.getElementById('hueBadge'),
    wheelDirection: document.getElementById('wheelDirection'),
    swatchStrip: document.getElementById('swatchStrip'),
    rerollBtn: document.getElementById('rerollBtn'),
  };

  profiles.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.label;
    els.colorProfile.appendChild(opt);
  });

  function render() {
    els.enabled.checked = !!state.enabled;
    els.showBorders.checked = !!state.showBorders;
    els.staggerRightEdge.checked = !!state.staggerRightEdge;
    els.includeFoldingRanges.checked = !!state.includeFoldingRanges;
    els.colorProfile.value = state.colorProfile;
    els.randomizeOnLaunch.checked = !!state.randomizeOnLaunch;
    els.baseHue.value = state.effectiveHue;
    els.hueBadge.textContent = state.effectiveHue + '°';
    els.hueBadge.style.background = 'hsla(' + state.effectiveHue + ', 65%, 24%, 0.9)';
    els.wheelDirection.value = state.wheelDirection;

    els.swatchStrip.innerHTML = '';
    (state.previewColors || []).forEach((c, idx) => {
      const div = document.createElement('div');
      div.className = 'swatch';
      div.textContent = 'Z' + idx;
      div.style.background = c.bg;
      div.style.borderLeft = '3px solid ' + c.leftBorder;
      els.swatchStrip.appendChild(div);
    });
  }

  function updateSetting(key, value) {
    vscode.postMessage({ type: 'updateSetting', key, value });
  }

  ['enabled', 'showBorders', 'staggerRightEdge', 'includeFoldingRanges', 'randomizeOnLaunch']
    .forEach(k => els[k].addEventListener('change', () => updateSetting(k, els[k].checked)));

  els.colorProfile.addEventListener('change', () => updateSetting('colorProfile', els.colorProfile.value));
  els.wheelDirection.addEventListener('change', () => updateSetting('wheelDirection', els.wheelDirection.value));
  els.baseHue.addEventListener('input', () => {
    els.hueBadge.textContent = els.baseHue.value + '°';
    updateSetting('baseHue', Number(els.baseHue.value));
  });

  els.rerollBtn.addEventListener('click', () => vscode.postMessage({ type: 'reroll' }));

  document.querySelectorAll('[data-fold]').forEach(btn => {
    btn.addEventListener('click', () => {
      vscode.postMessage({ type: 'foldTier', tier: Number(btn.getAttribute('data-fold')) });
    });
  });

  window.addEventListener('message', event => {
    if (event.data?.type === 'state') {
      state = event.data.state;
      render();
    }
  });

  render();
</script>
</body>
</html>`;
}

function openSettingsPanel(context, getState, onMessage) {
  if (activePanel) {
    activePanel.reveal(vscode.ViewColumn.Beside);
    activePanel.webview.postMessage({ type: 'state', state: getState() });
    return activePanel;
  }

  activePanel = vscode.window.createWebviewPanel(
    'strataBlocksSettings',
    'Z-Stack Code — Settings',
    vscode.ViewColumn.Beside,
    { enableScripts: true, retainContextWhenHidden: true }
  );

  activePanel.webview.html = getWebviewHtml(getState());

  activePanel.webview.onDidReceiveMessage(
    async (msg) => {
      await onMessage(msg);
      if (activePanel) {
        activePanel.webview.postMessage({ type: 'state', state: getState() });
      }
    },
    null,
    context.subscriptions
  );

  activePanel.onDidDispose(() => {
    activePanel = null;
  });

  return activePanel;
}

function syncSettingsPanel(getState) {
  if (activePanel) {
    activePanel.webview.postMessage({ type: 'state', state: getState() });
  }
}

module.exports = { openSettingsPanel, syncSettingsPanel };
