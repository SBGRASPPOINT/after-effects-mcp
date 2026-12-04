# 🎬 After Effects MCP Server

![Node.js](https://img.shields.io/badge/node-%3E=24.x-brightgreen.svg)
![Build](https://img.shields.io/badge/build-passing-success)
![License](https://img.shields.io/github/license/Dakkshin/after-effects-mcp)
![Platform](https://img.shields.io/badge/platform-after%20effects-blue)

✨ A Model Context Protocol (MCP) server for Adobe After Effects that enables AI assistants and other applications to control After Effects through a standardized protocol.

<a href="https://glama.ai/mcp/servers/@Dakkshin/after-effects-mcp">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/@Dakkshin/after-effects-mcp/badge" alt="mcp-after-effects MCP server" />
</a>

## Table of Contents
- [Features](#features)
  - [Core Composition Features](#core-composition-features)
  - [Layer Management](#layer-management)
  - [Animation Capabilities](#animation-capabilities)
- [Setup Instructions](#setup-instructions)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Update MCP Config](#Update-MCP-Config)
  - [Running the Server](#running-the-server)
- [Usage Guide](#usage-guide)
  - [Creating Compositions](#creating-compositions)
  - [Working with Layers](#working-with-layers)
  - [Animation](#animation)
- [Available MCP Tools](#available-mcp-tools)
- [For Developers](#for-developers)
  - [Project Structure](#project-structure)
  - [Building the Project](#building-the-project)
  - [Contributing](#contributing)
- [License](#license)

## 📦 Features

### 🎥 Core Composition Features
- **Create compositions** with custom settings (size, frame rate, duration, background color)
- **List all compositions** in a project
- **Get project information** such as frame rate, dimensions, and duration

### 🧱 Layer Management
- **Create text layers** with customizable properties (font, size, color, position)
- **Create shape layers** (rectangle, ellipse, polygon, star) with colors and strokes
- **Create solid/adjustment layers** for backgrounds and effects
- **Create camera layers** with configurable zoom and position
- **Create null objects** for animation control
- **Modify layer properties** like position, scale, rotation, opacity, timing
- **Toggle 2D/3D mode** for layers
- **Set blend modes** (normal, multiply, screen, etc.)
- **Track matte** support (alpha, luma, inverted)
- **Duplicate layers** with optional rename
- **Delete layers** from composition
- **Create/modify masks** with feather, expansion, and opacity

### 🌀 Animation Capabilities
- **Set keyframes** for layer properties (Position, Scale, Rotation, Opacity, etc.)
- **Apply expressions** to layer properties for dynamic animations
- **Batch set properties** across multiple layers at once

## ⚙️ Setup Instructions

### 🛠 Prerequisites
- Adobe After Effects (2022 or later)
- Node.js (v24 or later)
- npm or yarn package manager

### 📥 Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/Dakkshin/after-effects-mcp.git
   cd after-effects-mcp
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Build the project**
   ```bash
   npm run build
   # or
   yarn build
   ```

4. **Install the After Effects panel**
   ```bash
   npm run install-bridge
   # or
   yarn install-bridge
   ```
   This will copy the necessary scripts to your After Effects installation.

### 🔧 Update MCP Config

#### Option 1: Using .mcp.json (Recommended for Claude Code)
The repository includes a `.mcp.json` file for easy configuration. Copy or reference it in your MCP settings:

```json
{
  "mcpServers": {
    "AfterEffectsMCP": {
      "command": "node",
      "args": ["PATH/TO/after-effects-mcp/build/index.js"]
    }
  }
}
```

#### Option 2: Manual Configuration
Go to your client (e.g., Claude or Cursor) and update your config file:

```json
{
  "mcpServers": {
    "AfterEffectsMCP": {
      "command": "node",
      "args": ["C:\\Users\\Dakkshin\\after-effects-mcp\\build\\index.js"]
    }
  }
}
```

### ▶️ Running the Server

1. **Start the MCP server**
   ```bash
   npm start
   # or
   yarn start
   ```

2. **Open After Effects**

3. **Open the MCP Bridge Auto panel**
   - In After Effects, go to Window > mcp-bridge-auto.jsx
   - The panel will automatically check for commands every few seconds
   - Make sure the "Auto-run commands" checkbox is enabled

## 🚀 Usage Guide

Once you have the server running and the MCP Bridge panel open in After Effects, you can control After Effects through the MCP protocol. This allows AI assistants or custom applications to send commands to After Effects.

### 📘 Creating Compositions

You can create new compositions with custom settings:
- Name
- Width and height (in pixels)
- Frame rate
- Duration
- Background color

Example MCP tool usage (for developers):
```javascript
mcp_aftereffects_create_composition({
  name: "My Composition", 
  width: 1920, 
  height: 1080, 
  frameRate: 30,
  duration: 10
});
```

### ✍️ Working with Layers

You can create and modify different types of layers:

**Text layers:**
- Set text content, font, size, and color
- Position text anywhere in the composition
- Adjust timing and opacity

**Shape layers:**
- Create rectangles, ellipses, polygons, and stars
- Set fill and stroke colors
- Customize size and position

**Solid layers:**
- Create background colors
- Make adjustment layers for effects

### 🕹 Animation

You can animate layers with:

**Keyframes:**
- Set property values at specific times
- Create motion, scaling, rotation, and opacity changes
- Control the timing of animations

**Expressions:**
- Apply JavaScript expressions to properties
- Create dynamic, procedural animations
- Connect property values to each other

## 🛠 Available MCP Tools

| Command                     | Description                            |
|-----------------------------|----------------------------------------|
| `create-composition`        | Create a new composition               |
| `run-script`                | Run a JS script inside AE              |
| `get-results`               | Get script results                     |
| `get-help`                  | Help for available commands            |
| `setLayerKeyframe`          | Add keyframe to layer property         |
| `setLayerExpression`        | Add/remove expressions from properties|
| `setLayerProperties`        | Set layer properties (position, scale, rotation, opacity, blendMode, threeDLayer, trackMatteType, enabled, etc.) |
| `batchSetLayerProperties`  | Apply properties to multiple layers   |
| `getLayerInfo`              | Get layer info (position, 3D status)  |
| `createCamera`              | Create camera layer                   |
| `createNullObject`          | Create null object for animation      |
| `duplicateLayer`            | Duplicate a layer                     |
| `deleteLayer`               | Delete a layer                        |
| `setLayerMask`              | Create/modify layer masks             |

## 👨‍💻 For Developers

### 🧩 Project Structure

- `src/index.ts`: MCP server implementation
- `src/scripts/mcp-bridge-auto.jsx`: Main After Effects panel script
- `install-bridge.js`: Script to install the panel in After Effects

### 📦 Building the Project

```bash
npm run build
# or
yarn build
```

**Note:** This project uses esbuild for fast builds, replacing the previous TypeScript compiler approach that could run out of memory on larger codebases.

### 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=Dakkshin/after-effects-mcp&type=date&legend=top-left)](https://www.star-history.com/#Dakkshin/after-effects-mcp&type=date&legend=top-left)

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## AE 26.3 workflow tools (initial implementation)

Target: **Windows 11 / After Effects 26.3.0**. Node **24+** is required.
These tools have automated server/mock coverage, but have **not yet been verified
inside a live AE 26.3 installation**. API availability is checked where possible;
Object Matte automation, Substance assignment, SVG/logo workflows and UXP are not
part of this implementation.

**Upgrade both components together:** run `npm ci`, `npm run build`, then
`npm run install-bridge`. Close the old bridge window before opening the updated
one. The installer must copy **build/scripts/mcp-bridge-auto.jsx**, not the source
file: the build combines the parser, workflow handlers and UI into one script.
Use `AE_INSTALL_PATH` to select a nonstandard installation directory. If copying
is denied, use an elevated terminal or manually copy the built file. Enable
“Allow Scripts to Write Files and Access Network” in AE preferences.

| Tool | Purpose |
| --- | --- |
| `get-capabilities` | AE build and installed effect catalog |
| `inspect-properties` | Stable layer IDs, renderer list, incremental property inspection |
| `list-fonts` | Font PostScript names and available design axes |
| `style-text` | Create/style editable text; reports actual font |
| `add-text-animator` | Text animator with range selector, including variable font axis |
| `animate-property` | Keyframe batches, linear/hold interpolation, optional expressions |
| `set-property` | Static numeric/vector/boolean controls; refuses animated properties |
| `import-media` | Import local media and add it to a composition |
| `set-compositing` | Explicit matte source, parenting, adjustment-layer flag |
| `add-mask` | Add polygon mask with optional feather |
| `add-effect` | Add installed effect by match name, then inspect its controls |
| `create-scene-element` | Camera, light, null, or renderer selection |
| `create-mesh` | Native parametric mesh, gated on installed scripting API |
| `export-preview-frame` | Export PNG without overwriting an existing file |

### Suggested first test

1. Open a **disposable project**, run `get-capabilities`, then list compositions
   using `run-script` with `script: "listCompositions"`. Poll `get-results` with
   the returned `requestId`; use the composition's `id` as `compId`.
2. Call `style-text` with `{ "compId": 1, "text": "Hello AE", "fontSize": 96 }`,
   replacing `1` with the real composition ID.
3. Use the returned `layerId` with `inspect-properties`. Property paths are arrays
   of match names and/or 1-based property indices. For example, opacity is
   `["ADBE Transform Group", "ADBE Opacity"]`.
4. Animate opacity using `animate-property` with keys
   `[{"time":0,"value":0},{"time":1,"value":100}]`.
5. Export a frame with `export-preview-frame`, specifying a new `.png` path in an
   existing local directory on the **AE workstation**, not a remote client's disk.
6. For native 3D, inspect `renderers`, select the exact available renderer string,
   create a mesh, then inspect its geometry controls before modifying them.

### Bridge behavior and limitations

- Requests and correlated results now live under
  `Documents/ae-mcp-bridge/requests` and `results`. The old single-file protocol
  is no longer consumed. Keep one AE instance and one bridge panel open.
- New tools wait up to 10 seconds. An `unknown` timeout does **not** mean failure:
  poll `get-results` with the same `requestId`. Never automatically retry a
  mutation. Unstarted requests expire after 60 seconds.
- Closed/crashed AE can leave `.running` requests behind. They are deliberately
  **not replayed**. Inspect the project before deciding whether to retry.
- Results are retained for debugging; remove old results only when no client
  needs them. Automatic retention cleanup and heartbeat UI remain future work.
- `AE_MCP_READONLY=1` blocks server mutations (including frame export). This is
  not an OS security boundary: the bridge mailbox must remain private to your
  trusted local account. Expressions are executable AE code.
- Mutations are grouped for AE Undo, not transactional rollback. A failed
  operation can leave partial changes; inspect or undo before retrying.
- Static property edits refuse animated properties; legacy position setters no
  longer silently remove position keyframes. Existing other legacy behaviors
  have not all been modernized; prefer the new typed workflow tools.
- Per-character style ranges and automatic relink search remain planned. M2 adds
  easing, explicit relinking, save-as and guarded render-queue controls below.
  Mesh material assignment and Object Matte/Mask Tracker automation still require
  further API investigation.

Run `npm run typecheck` and `npm test` for local checks. See
[the development plan](docs/AE-2026-DEVELOPMENT-PLAN.md) for the broader roadmap.

## M2: core workflow and feedback

New canonical tools (legacy tool names remain available):

| Tool | Behavior |
| --- | --- |
| `inspect-project` | Complete project-item list, stable IDs, missing footage and comp settings |
| `relink-media` | Replace file-backed footage by item ID, retaining project references |
| `save-project-as` | Save to a **new absolute `.aep` path**; refuses existing files |
| `precompose-layers` | Move all attributes into a precomp using stable layer IDs |
| `get-render-templates` | Probe installed templates using a temporary queue item, then remove it |
| `inspect-render-queue` | Queue status, composition IDs, templates and output paths |
| `submit-render` | Add a disabled single-file AVI/QuickTime job with exact template names |
| `render-queue-item` | Render one verified job with `confirm: true`; temporarily disable other pending jobs |
| `get-workflow-help` | Catalog generated from canonical tool registrations, including parameters |

`animate-property` additionally accepts `bezier`, asymmetric `inInterpolation` /
`outInterpolation`, and `easeIn` / `easeOut` arrays of `{speed, influence}`.
Influence is 0.1–100. One ease entry broadcasts to every temporal dimension;
otherwise provide one per non-spatial vector dimension. Existing keys remain,
except a key at an explicitly supplied time is updated. Duplicate times and
invalid ease dimensions are rejected before key writes. Host write failures can
still leave partial changes; this is not a transaction.

`inspect-properties` now returns leaf values, keyframe times/values/interpolation
and expression errors. Use internal **match names** or inspected 1-based indices:
localized/display names and repeated ambiguous match names are rejected. After
adding/reordering effects or precomposing, inspect again before using indices.

### Live AE acceptance checklist (not yet verified in this environment)

1. Use a disposable project. Create a comp; obtain its `compId` from `inspect-project`.
2. Import a local asset using `import-media`. Relink its `itemId` to another test
   file with `relink-media`; confirm all referring layers update.
3. Animate a test property using bezier easing, then read it back through
   `inspect-properties`. Confirm an unrelated pre-existing key remains.
4. Precompose two layer IDs. Reinspect both compositions; IDs and property indices
   should never be assumed to survive structural edits.
5. Export a unique PNG review frame. Open it manually to check appearance/color.
6. Save using `save-project-as` to a new absolute `.aep` path. Repeat and confirm
   overwrite is refused. Save-as changes the project's current save location.
7. Call `get-render-templates` with the comp ID. Select installed templates
   producing **AVI or QuickTime**, then `submit-render` with their exact names and
   a new `.avi` / `.mov` output path matching that template.
8. Inspect the queue and call `render-queue-item` with the returned queue index,
   `compId`, exact output path, and `confirm: true`. Never reuse an index after
   manual queue changes without checking it again.
9. Rendering blocks AE scripting: after an MCP timeout, poll `get-results` with
   the same request ID; do not resubmit. Status cannot update during a blocking
   render through this panel. Verify the finished movie manually.

Sequence export, arbitrary output formats, render cancellation/progress callbacks,
automatic overwrite and full legacy-handler consolidation are not included.
Movie format detection currently uses AE's string settings `Format` field; if a
localized/custom template is not recognized, submission fails safely and removes
the temporary item. Verify on your AE language/build before production use.
Rebuild **and reinstall** the generated bridge before testing these tools.
