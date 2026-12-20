# Z-Stack Code

Z-stacked background code highlighting, color-wheel depth contrast, `// MARK:` section syncing, and tier-level code folding for VS Code and compatible editors.

## Installation

### Option 1: VS Code Marketplace (Recommended)
1. Open **Visual Studio Code**.
2. Open the **Extensions** view (`Cmd + Shift + X` on macOS, `Ctrl + Shift + X` on Windows/Linux).
3. Search for **`Z-Stack Code`** (by **KrtzCode**) and click **Install**.

Or install directly from the Marketplace web page:
- https://marketplace.visualstudio.com/items?itemName=KrtzCode.z-stack-code

### Option 2: VS Code Quick Open
1. Press **`Cmd + P`** (macOS) or **`Ctrl + P`** (Windows/Linux).
2. Paste and press Enter:
   ```text
   ext install KrtzCode.z-stack-code
   ```

### Option 3: Terminal (CLI)
```bash
code --install-extension KrtzCode.z-stack-code
```

### Option 4: Install from Source (For Developers / Local Builds)
```bash
git clone https://github.com/KrtzCode/Z-Stack-Code.git
cd Z-Stack-Code
npx @vscode/vsce package
```
Then in VS Code (or compatible editors like Antigravity, Cursor, or VSCodium):
1. Open **Extensions** (`Cmd + Shift + X` / `Ctrl + Shift + X`).
2. Click the **`...`** menu in the top-right corner → **Install from VSIX...**.
3. Select the generated `z-stack-code-*.vsix` file and reload the window.

---

## Features

- **Z-Stack Interval Flattening**: Nested scopes (`{ }`, `( )`, functions, structs, `switch`/`case` branches) are flattened per line so colors never muddy or alpha-blend together, even 7+ levels deep.
- **Bounded Rectangular Cards**: Left edges align to each block's indentation; right edges cap at the widest line inside the block (with optional staggering).
- **Color-Wheel Profiles**:
  - **Depth Spectrum** (`Blue → Teal → Green → Amber → Violet`)
  - **Opposite Wheel (Clockwise & Counter-Clockwise)**
  - **Random Opposite Wheel** & **Random Per Block**
  - **Fixed Base Hue** (`0–359°`) or **Randomize on Launch**
- **`// MARK:` & `// ====` Section Sync**: Highlights `// MARK:`, `// MARK: -`, `// ====`, and `// ----` chapter spans in sync with the Minimap.
- **Tier-Level Code Folding (`Option + Shift + \` / `Alt + Shift + \`)**: Fold all blocks at a specific depth tier at once while keeping outer layers open.
- **Live Settings UI**: Click **`Z-Stack Code`** in the bottom-right Status Bar or run **`Z-Stack Code: Open Settings`**.

---

## Usage & Shortcuts

| Action | Command | Shortcut |
| --- | --- | --- |
| Open Live Settings UI | `Z-Stack Code: Open Settings` | Click **`Z-Stack Code`** in Status Bar |
| Fold to Depth Tier | `Z-Stack Code: Fold to Depth Tier...` | **`Option + Shift + \`** (`Alt + Shift + \`) |
| Toggle Highlighting | `Z-Stack Code: Toggle Highlighting` | Command Palette (`Cmd/Ctrl + Shift + P`) |
| Switch Color Profile | `Z-Stack Code: Select Color Profile` | Command Palette (`Cmd/Ctrl + Shift + P`) |
| Roll Random Color Wheel | `Z-Stack Code: Randomize Color Wheel` | Command Palette (`Cmd/Ctrl + Shift + P`) |
| Unfold All | `Z-Stack Code: Unfold All` | Command Palette (`Cmd/Ctrl + Shift + P`) |

---

## License

MIT — see [LICENSE](LICENSE).
