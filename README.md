# Z-Stack Code

Z-stacked background scope highlighting, color-wheel contrast palettes, `// MARK:` chapter syncing, and tier-level code folding for VS Code and compatible editors.

## Features

- **Z-Stack Interval Flattening**: Nested scopes (`{ }`, `( )`, functions, structs, `switch`/`case` branches) are flattened per line so colors never muddy or alpha-blend together, even 7+ levels deep.
- **Bounded Rectangular Cards**: Left edges align to each block's indentation; right edges cap at the widest line inside the block (with optional staggering).
- **Color-Wheel Profiles**:
  - **Depth Spectrum** (Blue → Teal → Green → Amber → Violet)
  - **Opposite Wheel (Clockwise & Counter-Clockwise)**
  - **Random Opposite Wheel** & **Random Per Block**
  - **Fixed Base Hue** (`0–359°`) or **Randomize on Launch**
- **`// MARK:` & `// ====` Section Sync**: Highlights `// MARK:`, `// MARK: -`, `// ====`, and `// ----` chapter spans in sync with the Minimap.
- **Tier-Level Code Folding (`Option+Shift+\`)**: Fold all blocks at a specific Strata depth tier at once while keeping outer layers open.
- **Live Settings UI**: Click **`Z-Stack Code`** in the bottom-right Status Bar or run **`Z-Stack Code: Open Settings`**.

## Quick Install

### From Source (Symlink)
```bash
ln -s /path/to/strata-blocks ~/.vscode/extensions/strata-blocks
```
Then run **`Cmd + Shift + P` → `Developer: Reload Window`**.

### Package as `.vsix`
1. Set `"publisher"` in `package.json` to your Marketplace publisher ID.
2. Run:
   ```bash
   npx @vscode/vsce package
   ```
3. Install the generated `.vsix` via **Extensions → `...` → Install from VSIX...**.

## License

MIT — see [LICENSE](LICENSE).
