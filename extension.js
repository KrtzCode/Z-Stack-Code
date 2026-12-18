const vscode = require('vscode');
const { openSettingsPanel, syncSettingsPanel } = require('./settingsPanel');

const RANDOM_POOL_SIZE = 16;

const BLOCK_SYMBOL_KINDS = new Set([
  vscode.SymbolKind.Module,
  vscode.SymbolKind.Namespace,
  vscode.SymbolKind.Class,
  vscode.SymbolKind.Struct,
  vscode.SymbolKind.Interface,
  vscode.SymbolKind.Enum,
  vscode.SymbolKind.Function,
  vscode.SymbolKind.Method,
  vscode.SymbolKind.Constructor,
]);

const PROFILE_META = [
  {
    id: 'depth-spectrum',
    label: 'Depth Spectrum',
    description: 'Interpolates across the wheel (Blue -> Teal -> Green -> Amber -> Violet)',
  },
  {
    id: 'complementary-cw',
    label: 'Opposite Wheel (Clockwise)',
    description: 'Base hue -> 180 deg opposite clockwise',
  },
  {
    id: 'complementary-ccw',
    label: 'Opposite Wheel (Counter-Clockwise)',
    description: 'Base hue -> 180 deg opposite counter-clockwise',
  },
  {
    id: 'random-wheel-arc',
    label: 'Random Opposite Wheel',
    description: 'Random start hue -> 180 deg opposite, interpolated across file depth',
  },
  {
    id: 'random-per-block',
    label: 'Random Per Block',
    description: 'Distinct seeded hue for each individual code block',
  },
];

const WHEEL_PROFILES = {
  'depth-spectrum': {
    start: { h: 215, s: 65, l: 56 },
    end: { h: 278, s: 72, l: 60 },
    defaultDir: -1,
  },
  'complementary-cw': {
    start: { h: 215, s: 62, l: 56 },
    end: { h: 35, s: 84, l: 58 },
    defaultDir: 1,
  },
  'complementary-ccw': {
    start: { h: 215, s: 62, l: 56 },
    end: { h: 35, s: 84, l: 58 },
    defaultDir: -1,
  },
};

function makeColorsFromHsl(h, s, l, t) {
  const bgAlpha = 0.88;
  const solidLight = Math.round(13 + (l / 100) * (7 + t * 8));
  const leftAlpha = Math.min(0.45 + t * 0.45, 0.92).toFixed(2);
  const rightAlpha = Math.min(0.28 + t * 0.3, 0.6).toFixed(2);
  const hue = Math.round(((h % 360) + 360) % 360);
  const sat = Math.round(s);
  const borderLight = Math.round(l);
  return {
    bg: `hsla(${hue}, ${sat}%, ${solidLight}%, ${bgAlpha})`,
    leftBorder: `hsla(${hue}, ${sat}%, ${borderLight}%, ${leftAlpha})`,
    rightBorder: `hsla(${hue}, ${sat}%, ${borderLight}%, ${rightAlpha})`,
  };
}

function wheelArcDelta(startHue, endHue, dir) {
  if (dir >= 0) {
    return ((endHue - startHue) % 360 + 360) % 360;
  }
  return -(((startHue - endHue) % 360 + 360) % 360);
}

function buildPalette(profile, levelCount, wheelDirection, anchorHue, randomSeed) {
  const count = Math.max(1, levelCount);

  if (profile === 'random-per-block') {
    return Array.from({ length: RANDOM_POOL_SIZE }, (_, idx) => {
      const hue = (anchorHue + randomSeed * 137.508 + idx * 137.508) % 360;
      const sat = 66 + (idx % 3) * 8;
      const light = 54 + (idx % 2) * 4;
      const t = (idx % 5) / 4;
      return makeColorsFromHsl(hue, sat, light, t);
    });
  }

  let spec;
  if (profile === 'random-wheel-arc') {
    const startHue = (anchorHue + randomSeed * 37) % 360;
    const endHue = (startHue + 180) % 360;
    const defaultDir = randomSeed % 2 === 0 ? 1 : -1;
    spec = {
      start: { h: startHue, s: 52, l: 55 },
      end: { h: endHue, s: 84, l: 58 },
      defaultDir,
    };
  } else if (profile === 'complementary-cw' || profile === 'complementary-ccw') {
    spec = {
      start: { h: anchorHue, s: 62, l: 56 },
      end: { h: (anchorHue + 180) % 360, s: 84, l: 58 },
      defaultDir: profile === 'complementary-cw' ? 1 : -1,
    };
  } else {
    spec = WHEEL_PROFILES['depth-spectrum'];
  }

  const dir =
    wheelDirection === 'clockwise'
      ? 1
      : wheelDirection === 'counterClockwise'
      ? -1
      : spec.defaultDir;

  const delta = wheelArcDelta(spec.start.h, spec.end.h, dir);

  return Array.from({ length: count }, (_, idx) => {
    const t = count <= 1 ? 0 : idx / (count - 1);
    const h = spec.start.h + delta * t;
    const s = spec.start.s + (spec.end.s - spec.start.s) * t;
    const l = spec.start.l + (spec.end.l - spec.start.l) * t;
    return makeColorsFromHsl(h, s, l, t);
  });
}

const SECTION_COLORS = {
  bg: 'hsla(135, 42%, 14%, 0.88)',
  leftBorder: 'rgba(63, 185, 80, 0.65)',
  rightBorder: 'rgba(63, 185, 80, 0.35)',
};

function toVisualCol(text, charIdx, tabSize) {
  let col = 0;
  for (let i = 0; i < charIdx && i < text.length; i++) {
    if (text[i] === '\t') {
      col += tabSize - (col % tabSize);
    } else {
      col += 1;
    }
  }
  return col;
}

function visualColToCharIdx(text, targetCol, tabSize) {
  let col = 0;
  for (let i = 0; i < text.length; i++) {
    if (col >= targetCol) return i;
    if (text[i] === '\t') {
      col += tabSize - (col % tabSize);
    } else {
      col += 1;
    }
  }
  return text.length;
}

function getBlockBounds(doc, startLine, endLine, tabSize, extraRightCh) {
  let minLeft = Infinity;
  let maxRight = 0;

  for (let line = startLine; line <= endLine && line < doc.lineCount; line++) {
    const text = doc.lineAt(line).text;
    const trimmedRight = text.trimEnd();
    if (trimmedRight.length === 0) continue;

    const firstNonWs = text.search(/\S/);
    if (firstNonWs !== -1) {
      const leftCol = toVisualCol(text, firstNonWs, tabSize);
      if (leftCol < minLeft) minLeft = leftCol;
    }

    const rightCol = toVisualCol(text, trimmedRight.length, tabSize);
    if (rightCol > maxRight) maxRight = rightCol;
  }

  if (minLeft === Infinity) minLeft = 0;
  const rightEdgeCol = Math.max(minLeft + 4, maxRight + 2 + extraRightCh);
  return { leftCol: minLeft, rightEdgeCol };
}

function collectSectionSpans(doc) {
  const spans = [];
  const open = [];

  for (let i = 0; i < doc.lineCount; i++) {
    const raw = doc.lineAt(i).text;
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;

    const indent = raw.search(/\S/);
    const isChapter =
      trimmed.startsWith('// ====') || /^\/\/\s*MARK:\s*-/.test(trimmed);
    const isSubChapter =
      !isChapter &&
      (trimmed.startsWith('// ----') || /^\/\/\s*MARK:\s*/.test(trimmed));

    if (isChapter || isSubChapter) {
      while (open.length > 0) {
        const top = open[open.length - 1];
        if (
          top.indent > indent ||
          (top.indent === indent && (isChapter || !top.isChapter))
        ) {
          open.pop();
          if (i - 1 > top.start) {
            spans.push({ start: top.start, end: i - 1, isChapter: top.isChapter });
          }
        } else {
          break;
        }
      }
      open.push({ start: i, indent, isChapter });
    } else if (!trimmed.startsWith('//')) {
      // Close any inner MARK/section when an enclosing scope closes (e.g. '}')
      while (open.length > 0 && indent < open[open.length - 1].indent) {
        const closed = open.pop();
        if (i - 1 > closed.start) {
          spans.push({ start: closed.start, end: i - 1, isChapter: closed.isChapter });
        }
      }
    }
  }

  while (open.length > 0) {
    const closed = open.pop();
    if (doc.lineCount - 1 > closed.start) {
      spans.push({
        start: closed.start,
        end: doc.lineCount - 1,
        isChapter: closed.isChapter,
      });
    }
  }

  return spans;
}

function collectFallbackBlocks(doc, seenKeys) {
  const results = [];
  const stack = [];
  const caseStack = [];
  let inBlockComment = false;

  for (let line = 0; line < doc.lineCount; line++) {
    const raw = doc.lineAt(line).text;
    const trimmed = raw.trim();

    const indent = raw.search(/\S/);
    if (indent !== -1 && !inBlockComment && !trimmed.startsWith('//')) {
      while (caseStack.length > 0 && indent < caseStack[caseStack.length - 1].indent) {
        const closed = caseStack.pop();
        if (line - 1 > closed.start) {
          results.push({ start: closed.start, end: line - 1 });
        }
      }

      const isCaseLine = /^(case\b.*:|default\s*:)/.test(trimmed);
      if (isCaseLine) {
        if (
          caseStack.length > 0 &&
          caseStack[caseStack.length - 1].indent === indent
        ) {
          const prevCase = caseStack.pop();
          if (line - 1 > prevCase.start) {
            results.push({ start: prevCase.start, end: line - 1 });
          }
        }
        caseStack.push({ start: line, indent });
      } else if (
        caseStack.length > 0 &&
        indent === caseStack[caseStack.length - 1].indent &&
        trimmed.startsWith('}')
      ) {
        const closed = caseStack.pop();
        if (line - 1 > closed.start) {
          results.push({ start: closed.start, end: line - 1 });
        }
      }
    }

    let inString = null;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      const next = raw[i + 1];

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }

      if (inString) {
        if (ch === '\\') {
          i++;
        } else if (ch === inString) {
          inString = null;
        }
        continue;
      }

      if (ch === '/' && next === '/') break;
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        inString = ch;
        continue;
      }

      if (ch === '{' || ch === '(') {
        stack.push({ ch, line });
      } else if (ch === '}' || ch === ')') {
        const openCh = ch === '}' ? '{' : '(';
        for (let s = stack.length - 1; s >= 0; s--) {
          if (stack[s].ch === openCh) {
            const open = stack.splice(s, 1)[0];
            if (line > open.line) {
              results.push({ start: open.line, end: line });
            }
            break;
          }
        }
      }
    }
  }

  return results.filter((r) => !seenKeys.has(`${r.start}:${r.end}`));
}

async function collectDepthBlocks(doc, includeFoldingRanges) {
  const candidates = [];
  const seenKeys = new Set();

  function addCandidate(start, end) {
    if (end <= start) return;
    const key = `${start}:${end}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    candidates.push({ start, end });
  }

  const symbols = await vscode.commands.executeCommand(
    'vscode.executeDocumentSymbolProvider',
    doc.uri
  );

  if (Array.isArray(symbols)) {
    function walk(nodes) {
      for (const node of nodes) {
        if (BLOCK_SYMBOL_KINDS.has(node.kind)) {
          addCandidate(node.range.start.line, node.range.end.line);
        }
        if (node.children && node.children.length > 0) {
          walk(node.children);
        }
      }
    }
    walk(symbols);
  }

  if (includeFoldingRanges) {
    const foldingRanges = await vscode.commands.executeCommand(
      'vscode.executeFoldingRangeProvider',
      doc.uri
    );

    if (Array.isArray(foldingRanges)) {
      for (const fr of foldingRanges) {
        if (!fr.kind) {
          addCandidate(fr.start, fr.end);
        }
      }
    }
  }

  for (const fb of collectFallbackBlocks(doc, seenKeys)) {
    addCandidate(fb.start, fb.end);
  }

  candidates.sort((a, b) => a.start - b.start || b.end - a.end);

  const blocks = [];
  let maxDepth = 0;
  for (const c of candidates) {
    let rawDepth = 0;
    for (const parent of blocks) {
      if (c.start >= parent.start && c.end <= parent.end) {
        rawDepth = Math.max(rawDepth, parent.rawDepth + 1);
      }
    }
    if (rawDepth > maxDepth) maxDepth = rawDepth;
    blocks.push({ start: c.start, end: c.end, rawDepth });
  }

  return { blocks, maxDepth };
}

function flattenLineBlocks(activeBlocks) {
  if (activeBlocks.length === 0) return [];

  const pointSet = new Set();
  for (const b of activeBlocks) {
    pointSet.add(b.leftCol);
    pointSet.add(b.rightEdgeCol);
  }
  const points = Array.from(pointSet).sort((a, b) => a - b);
  if (points.length < 2) return [];

  const segments = [];
  for (let i = 0; i < points.length - 1; i++) {
    const startCol = points[i];
    const endCol = points[i + 1];
    if (startCol >= endCol) continue;

    let winner = null;
    for (let j = activeBlocks.length - 1; j >= 0; j--) {
      const b = activeBlocks[j];
      if (b.leftCol <= startCol && b.rightEdgeCol >= endCol) {
        winner = b;
        break;
      }
    }
    if (!winner) continue;

    const prev = segments[segments.length - 1];
    if (prev && prev.block === winner && prev.endCol === startCol) {
      prev.endCol = endCol;
    } else {
      segments.push({ startCol, endCol, block: winner });
    }
  }

  return segments;
}

function createDecorationsFromPalette(palette, showBorders) {
  return palette.map((colors) => ({
    withBorder: vscode.window.createTextEditorDecorationType(
      showBorders
        ? {
            isWholeLine: false,
            backgroundColor: colors.bg,
            borderWidth: '0 0 0 2px',
            borderStyle: 'solid',
            borderColor: colors.leftBorder,
          }
        : {
            isWholeLine: false,
            backgroundColor: colors.bg,
          }
    ),
    noBorder: vscode.window.createTextEditorDecorationType({
      isWholeLine: false,
      backgroundColor: colors.bg,
    }),
  }));
}

function createSectionDecoration(showBorders) {
  return {
    withBorder: vscode.window.createTextEditorDecorationType(
      showBorders
        ? {
            isWholeLine: false,
            backgroundColor: SECTION_COLORS.bg,
            borderWidth: '0 0 0 3px',
            borderStyle: 'solid',
            borderColor: SECTION_COLORS.leftBorder,
          }
        : {
            isWholeLine: false,
            backgroundColor: SECTION_COLORS.bg,
          }
    ),
    noBorder: vscode.window.createTextEditorDecorationType({
      isWholeLine: false,
      backgroundColor: SECTION_COLORS.bg,
    }),
  };
}

function activate(context) {
  let config = vscode.workspace.getConfiguration('strataBlocks');
  let enabled = config.get('enabled', true);
  let colorProfile = config.get('colorProfile', 'depth-spectrum');
  let randomizeOnLaunch = config.get('randomizeOnLaunch', false);
  let baseHue = config.get('baseHue', 205);
  let wheelDirection = config.get('wheelDirection', 'auto');
  let showBorders = config.get('showBorders', true);
  let staggerRightEdge = config.get('staggerRightEdge', true);
  let includeFoldingRanges = config.get('includeFoldingRanges', true);

  let randomSeed = Math.floor(Math.random() * 1000) + 1;
  let launchHue = Math.floor(Math.random() * 360);
  let lastTextEditor = vscode.window.activeTextEditor;

  let currentLevelCount = 6;
  let paletteKey = '';
  let palette = [];
  let depthDecorations = [];
  let sectionDecoration = createSectionDecoration(showBorders);

  function getEffectiveHue() {
    return randomizeOnLaunch ? launchHue : baseHue;
  }

  function disposeDepthDecorations() {
    depthDecorations.forEach((pair) => {
      pair.withBorder.dispose();
      pair.noBorder.dispose();
    });
    depthDecorations = [];
  }

  function disposeSectionDecoration() {
    sectionDecoration.withBorder.dispose();
    sectionDecoration.noBorder.dispose();
  }

  function ensurePalette(levelCount) {
    const effHue = getEffectiveHue();
    const nextKey = `${colorProfile}:${levelCount}:${wheelDirection}:${effHue}:${randomSeed}:${showBorders}`;
    if (nextKey === paletteKey) return;
    paletteKey = nextKey;
    currentLevelCount = levelCount;
    disposeDepthDecorations();
    disposeSectionDecoration();
    palette = buildPalette(colorProfile, levelCount, wheelDirection, effHue, randomSeed);
    depthDecorations = createDecorationsFromPalette(palette, showBorders);
    sectionDecoration = createSectionDecoration(showBorders);
  }

  function clearEditor(editor) {
    if (!editor) return;
    editor.setDecorations(sectionDecoration.withBorder, []);
    editor.setDecorations(sectionDecoration.noBorder, []);
    depthDecorations.forEach((pair) => {
      editor.setDecorations(pair.withBorder, []);
      editor.setDecorations(pair.noBorder, []);
    });
  }

  function getSettingsState() {
    const previewColors = buildPalette(
      colorProfile,
      6,
      wheelDirection,
      getEffectiveHue(),
      randomSeed
    );
    return {
      enabled,
      colorProfile,
      randomizeOnLaunch,
      baseHue,
      effectiveHue: getEffectiveHue(),
      wheelDirection,
      showBorders,
      staggerRightEdge,
      includeFoldingRanges,
      profiles: PROFILE_META,
      previewColors,
    };
  }

  ensurePalette(currentLevelCount);

  async function updateDecorations(editor) {
    const targetEditor = editor || lastTextEditor;
    if (!targetEditor || targetEditor.document.isClosed) return;
    if (!enabled) {
      clearEditor(targetEditor);
      return;
    }

    const doc = targetEditor.document;
    const rawTabSize = targetEditor.options.tabSize;
    const tabSize = typeof rawTabSize === 'number' && rawTabSize > 0 ? rawTabSize : 4;

    const { blocks: depthBlocks, maxDepth } = await collectDepthBlocks(
      doc,
      includeFoldingRanges
    );
    if (targetEditor.document.isClosed || !enabled) return;

    const levelCount =
      colorProfile === 'random-per-block'
        ? RANDOM_POOL_SIZE
        : Math.max(2, maxDepth + 1);
    ensurePalette(levelCount);

    const allBlocks = [];

    for (const span of collectSectionSpans(doc)) {
      const extraRight = staggerRightEdge ? Math.min(maxDepth + 1, 6) : 0;
      const bounds = getBlockBounds(doc, span.start, span.end, tabSize, extraRight);
      allBlocks.push({
        start: span.start,
        end: span.end,
        leftCol: bounds.leftCol,
        rightEdgeCol: bounds.rightEdgeCol,
        isSection: true,
        zOrder: span.isChapter ? -2 : -1,
        spanLen: span.end - span.start,
        slot: 0,
        colors: SECTION_COLORS,
      });
    }

    depthBlocks.forEach((block, blockIdx) => {
      const extraRight = staggerRightEdge
        ? Math.max(0, Math.min(maxDepth - block.rawDepth, 5))
        : 0;
      const bounds = getBlockBounds(doc, block.start, block.end, tabSize, extraRight);
      const slot =
        colorProfile === 'random-per-block'
          ? blockIdx % palette.length
          : Math.min(block.rawDepth, palette.length - 1);
      allBlocks.push({
        start: block.start,
        end: block.end,
        leftCol: bounds.leftCol,
        rightEdgeCol: bounds.rightEdgeCol,
        isSection: false,
        zOrder: block.rawDepth,
        spanLen: block.end - block.start,
        slot,
        colors: palette[slot],
      });
    });

    allBlocks.sort((a, b) => a.zOrder - b.zOrder || b.spanLen - a.spanLen);

    const lineBlocks = new Map();
    for (const b of allBlocks) {
      for (let line = b.start; line <= b.end && line < doc.lineCount; line++) {
        if (!lineBlocks.has(line)) lineBlocks.set(line, []);
        lineBlocks.get(line).push(b);
      }
    }

    const sectionBuckets = { withBorder: [], noBorder: [] };
    const depthBuckets = Array.from({ length: palette.length }, () => ({
      withBorder: [],
      noBorder: [],
    }));

    for (const [line, blocksOnLine] of lineBlocks.entries()) {
      const text = doc.lineAt(line).text;
      const endChar = text.trimEnd().length;
      const lineEndCol = toVisualCol(text, endChar, tabSize);
      const segments = flattenLineBlocks(blocksOnLine);

      for (const seg of segments) {
        const b = seg.block;
        const isLeftEdge = seg.startCol === b.leftCol;
        const isRightEdge = seg.endCol === b.rightEdgeCol;
        const target = b.isSection ? sectionBuckets : depthBuckets[b.slot];
        const bucket = isLeftEdge ? target.withBorder : target.noBorder;
        const borderLeftCss =
          showBorders && isLeftEdge
            ? `border-left: ${b.isSection ? '3px' : '2px'} solid ${b.colors.leftBorder};`
            : '';
        const borderRightCss =
          showBorders && isRightEdge
            ? `border-right: 1px solid ${b.colors.rightBorder};`
            : '';

        if (seg.endCol <= lineEndCol) {
          const sChar = visualColToCharIdx(text, seg.startCol, tabSize);
          const eChar = visualColToCharIdx(text, seg.endCol, tabSize);
          if (sChar < eChar) {
            bucket.push({ range: new vscode.Range(line, sChar, line, eChar) });
          }
        } else if (seg.startCol < lineEndCol) {
          const sChar = visualColToCharIdx(text, seg.startCol, tabSize);
          const remaining = seg.endCol - lineEndCol;
          bucket.push({
            range: new vscode.Range(line, sChar, line, endChar),
            renderOptions: {
              after: {
                contentText: '\u200B',
                width: `${remaining}ch`,
                height: '100%',
                backgroundColor: b.colors.bg,
                textDecoration: `none; position: absolute; top: 0; z-index: -1; pointer-events: none; box-sizing: border-box; ${borderRightCss}`,
              },
            },
          });
        } else {
          const offsetCh = seg.startCol - lineEndCol;
          const widthCh = seg.endCol - seg.startCol;
          target.noBorder.push({
            range: new vscode.Range(line, endChar, line, endChar),
            renderOptions: {
              after: {
                contentText: '\u200B',
                width: `${widthCh}ch`,
                height: '100%',
                backgroundColor: b.colors.bg,
                textDecoration: `none; position: absolute; top: 0; z-index: -1; margin-left: ${offsetCh}ch; pointer-events: none; box-sizing: border-box; ${borderLeftCss} ${borderRightCss}`,
              },
            },
          });
        }
      }
    }

    targetEditor.setDecorations(sectionDecoration.withBorder, sectionBuckets.withBorder);
    targetEditor.setDecorations(sectionDecoration.noBorder, sectionBuckets.noBorder);
    depthDecorations.forEach((pair, idx) => {
      targetEditor.setDecorations(pair.withBorder, depthBuckets[idx].withBorder);
      targetEditor.setDecorations(pair.noBorder, depthBuckets[idx].noBorder);
    });
  }

  let timeout = null;
  function triggerUpdate(editor) {
    if (editor) lastTextEditor = editor;
    clearTimeout(timeout);
    timeout = setTimeout(() => updateDecorations(editor), 120);
  }

  async function foldAtTier(targetTier) {
    const editor = vscode.window.activeTextEditor || lastTextEditor;
    if (!editor || editor.document.isClosed) return;

    const { blocks } = await collectDepthBlocks(
      editor.document,
      includeFoldingRanges
    );

    await vscode.window.showTextDocument(editor.document, editor.viewColumn);
    await vscode.commands.executeCommand('editor.unfoldAll');
    if (targetTier < 0) {
      vscode.window.setStatusBarMessage('Z-Stack Code: Unfolded all', 2000);
      return;
    }

    const lines = Array.from(
      new Set(blocks.filter((b) => b.rawDepth === targetTier).map((b) => b.start))
    );

    if (lines.length > 0) {
      await vscode.commands.executeCommand('editor.fold', {
        selectionLines: lines,
      });
    }

    vscode.window.setStatusBarMessage(
      `Z-Stack Code: Folded ${lines.length} block(s) at Tier ${targetTier}`,
      2500
    );
  }

  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    100
  );
  statusBarItem.text = '$(layers) Z-Stack Code';
  statusBarItem.tooltip = 'Open Z-Stack Code Settings';
  statusBarItem.command = 'strata-blocks.openSettings';
  statusBarItem.show();

  const openSettingsCmd = vscode.commands.registerCommand(
    'strata-blocks.openSettings',
    () => {
      openSettingsPanel(context, getSettingsState, async (msg) => {
        if (msg.type === 'updateSetting') {
          await vscode.workspace
            .getConfiguration('strataBlocks')
            .update(msg.key, msg.value, vscode.ConfigurationTarget.Global);
        } else if (msg.type === 'reroll') {
          randomSeed = Math.floor(Math.random() * 10000) + 1;
          launchHue = Math.floor(Math.random() * 360);
          if (!randomizeOnLaunch) {
            await vscode.workspace
              .getConfiguration('strataBlocks')
              .update('baseHue', launchHue, vscode.ConfigurationTarget.Global);
          }
          updateDecorations(lastTextEditor);
        } else if (msg.type === 'foldTier') {
          await foldAtTier(msg.tier);
        }
      });
    }
  );

  const toggleCmd = vscode.commands.registerCommand('strata-blocks.toggle', async () => {
    enabled = !enabled;
    await vscode.workspace
      .getConfiguration('strataBlocks')
      .update('enabled', enabled, vscode.ConfigurationTarget.Global);
    updateDecorations(lastTextEditor);
    vscode.window.setStatusBarMessage(
      `Z-Stack Code: ${enabled ? 'Enabled' : 'Disabled'}`,
      2500
    );
  });

  const selectProfileCmd = vscode.commands.registerCommand(
    'strata-blocks.selectProfile',
    async () => {
      const picked = await vscode.window.showQuickPick(
        PROFILE_META.map((p) => ({
          label: p.label,
          description: p.id === colorProfile ? '(Active)' : '',
          detail: p.description,
          id: p.id,
        })),
        { placeHolder: 'Choose a Z-Stack Code color profile' }
      );
      if (!picked) return;

      colorProfile = picked.id;
      await vscode.workspace
        .getConfiguration('strataBlocks')
        .update('colorProfile', colorProfile, vscode.ConfigurationTarget.Global);
      updateDecorations(lastTextEditor);
      vscode.window.setStatusBarMessage(
        `Z-Stack Code: ${picked.label}`,
        2500
      );
    }
  );

  const randomizeCmd = vscode.commands.registerCommand(
    'strata-blocks.randomizeColors',
    async () => {
      randomSeed = Math.floor(Math.random() * 10000) + 1;
      launchHue = Math.floor(Math.random() * 360);
      if (!randomizeOnLaunch) {
        await vscode.workspace
          .getConfiguration('strataBlocks')
          .update('baseHue', launchHue, vscode.ConfigurationTarget.Global);
      }
      updateDecorations(lastTextEditor);
      syncSettingsPanel(getSettingsState);
      vscode.window.setStatusBarMessage(
        `Z-Stack Code: Rolled base hue ${launchHue} deg`,
        2500
      );
    }
  );

  const foldToTierCmd = vscode.commands.registerCommand(
    'strata-blocks.foldToTier',
    async () => {
      const editor = vscode.window.activeTextEditor || lastTextEditor;
      if (!editor) return;

      const { blocks, maxDepth } = await collectDepthBlocks(
        editor.document,
        includeFoldingRanges
      );

      const items = [
        {
          label: '$(unfold) Unfold All',
          description: 'Expand every block',
          tier: -1,
        },
      ];

      for (let tier = 0; tier <= maxDepth; tier++) {
        const atTier = blocks.filter((b) => b.rawDepth === tier);
        if (atTier.length === 0) continue;
        const sample = editor.document
          .lineAt(atTier[0].start)
          .text.trim()
          .slice(0, 50);
        items.push({
          label: `Tier ${tier}${tier === 0 ? ' (Outermost)' : ''}`,
          description: `${atTier.length} block(s)`,
          detail: `e.g. ${sample}`,
          tier,
        });
      }

      const picked = await vscode.window.showQuickPick(items, {
        placeHolder: 'Fold all blocks at a Strata depth tier (keeps outer tiers open)',
      });
      if (!picked) return;
      await foldAtTier(picked.tier);
    }
  );

  const foldTier1Cmd = vscode.commands.registerCommand('strata-blocks.foldTier1', () => foldAtTier(1));
  const foldTier2Cmd = vscode.commands.registerCommand('strata-blocks.foldTier2', () => foldAtTier(2));
  const foldTier3Cmd = vscode.commands.registerCommand('strata-blocks.foldTier3', () => foldAtTier(3));
  const foldTier4Cmd = vscode.commands.registerCommand('strata-blocks.foldTier4', () => foldAtTier(4));
  const unfoldAllCmd = vscode.commands.registerCommand('strata-blocks.unfoldAll', () => foldAtTier(-1));

  context.subscriptions.push(
    statusBarItem,
    openSettingsCmd,
    toggleCmd,
    selectProfileCmd,
    randomizeCmd,
    foldToTierCmd,
    foldTier1Cmd,
    foldTier2Cmd,
    foldTier3Cmd,
    foldTier4Cmd,
    unfoldAllCmd,
    vscode.window.onDidChangeActiveTextEditor(triggerUpdate),
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (vscode.window.activeTextEditor?.document === e.document) {
        triggerUpdate(vscode.window.activeTextEditor);
      }
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration('strataBlocks')) return;
      config = vscode.workspace.getConfiguration('strataBlocks');
      enabled = config.get('enabled', true);
      colorProfile = config.get('colorProfile', 'depth-spectrum');
      randomizeOnLaunch = config.get('randomizeOnLaunch', false);
      baseHue = config.get('baseHue', 205);
      wheelDirection = config.get('wheelDirection', 'auto');
      showBorders = config.get('showBorders', true);
      staggerRightEdge = config.get('staggerRightEdge', true);
      includeFoldingRanges = config.get('includeFoldingRanges', true);
      updateDecorations(lastTextEditor);
      syncSettingsPanel(getSettingsState);
    }),
    {
      dispose: () => {
        clearTimeout(timeout);
        disposeDepthDecorations();
        disposeSectionDecoration();
      },
    }
  );

  triggerUpdate(vscode.window.activeTextEditor);
}

function deactivate() {}

module.exports = { activate, deactivate };
