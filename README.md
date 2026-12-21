<p align="center">
  <img src="src/assets/timingsketch.svg" width="72" alt="TimingSketch logo">
</p>

<h1 align="center">TimingSketch</h1>

<p align="center"><strong>一个 HTML 文件，随时随地绘制数字电路时序图。</strong><br>
Mouse-driven digital timing diagrams for FPGA, ASIC and RTL engineers.</p>

<p align="center">单文件 · 完全离线 · 无需安装 · 可编辑工程 · SVG / PNG 导出</p>

<p align="center"><a href="#中文">中文</a> | <a href="#english">English</a></p>

---

## 中文

TimingSketch 是为 FPGA、ASIC 和 RTL 工程师设计的轻量级时序图工具。它适用于 RTL 设计草稿、接口协议分析、流水线和握手逻辑说明，以及技术文档中的正式时序图。

不必手写一串 0、1 就能画出波形：使用鼠标点击、拖拽、复制、标注，草稿和正式图共享同一个工程。它不是仿真器，也不读取仿真波形文件。

### 1. 下载与运行

**普通使用者只需要一个文件：`TimingSketch.html`。**

- 在线体验：[GitHub Pages](https://mingfeii.github.io/timing-sketch/)（首次部署成功后可用）。

- 如果仓库已发布版本，请到 [GitHub Releases](https://github.com/mingfeii/timing-sketch/releases) 下载该 HTML 文件；尚无发布版本时可按下方「从源码运行」构建。
- 双击 HTML，在现代 Edge、Chrome 或其他兼容浏览器中打开。
- 无需安装 Node.js、无需联网、无需启动 Web 服务，也无需复制其他依赖。
- 可以通过 U 盘、邮件或内部共享目录分发给同事。

可选文件 `TimingSketch.ico` 用于 Windows 桌面快捷方式的自定义图标；HTML 已内嵌应用 Logo 和标签页图标，不依赖 ICO。

### 2. 功能一览

| 功能 | 说明 |
| --- | --- |
| Clock / Digital / Bus | 可设置分频、占空比及边沿相位的自动时钟，0/1/X/Z 逻辑电平，可批量填写总线 |
| 鼠标绘制与编辑 | 点击切换、拖动涂画、边沿及总线边界调整 |
| 波形块编辑 | 多信号矩形选区、复制粘贴、移动和批量重复 |
| 时间与画布 | 自动扩展、固定信号列表与时间轴、缩放平移、全局插入/删除时间 |
| 时间吸附 | 默认半周期，支持整周期、1/4、1/8 周期和 1 tick 精度自由编辑 |
| 标注 | 持久参考线、文字注释、双向时间间隔箭头 |
| 工程文件 | JSON 保存、打开、本地自动恢复、撤销/重做 |
| 文档导出 | SVG、1–4 倍 PNG，支持裁剪、黑白/彩色、白色/透明背景 |
| RTL 端口导入 | 从常见 ANSI Verilog/SystemVerilog 端口声明创建信号 |
| 界面 | 浅色/深色主题、可折叠属性面板 |

### 3. 一分钟上手

1. **开始工程：** 点击 `New` 创建空白工程，或者点击 `Example` 加载 Ready/Valid 寄存器切片示例（会替换当前工程，请先保存）。
2. **添加信号：** 点击左上角 `+ Add`，选择 Clock、Digital 或 Bus。选中左侧信号名，在 Properties 修改名称、时钟周期、占空比、相位等参数。
3. **绘制波形：** 按 `D` 进入 Draw 模式。数字信号可点击或按住左键拖画；总线直接拖出区间，然后输入数据标签，如 `0xA5`、`IDLE`、`D0`。
4. **调整边沿：** 按 `E` 进入 Edge 模式，将上升沿、下降沿或者 Bus 边界拖到目标时间。默认半周期吸附，两个时钟沿都可以作为绘制位置。
5. **复用波形：** 按 `V` 进入 Select 模式，拖出一个或多个信号的时序区间。用 `Ctrl+C` / `Ctrl+V` 复制粘贴，或用 `R` 批量追加相同波形。追加和粘贴会覆盖目标区间的原数据。
6. **补充标注：** 点击 `Mark` 选择参考线、文字或时间箭头，直接在画布上点击或拖动放置；可在属性面板设置准确时间与标签。
7. **保存或导出：** 点击 `Save` 保存可编辑工程；点击 `Export…` 预览并输出正式图片。

### 4. 示例

以下示例图均由 TimingSketch 自己的 SVG 导出功能生成。示例工程可以下载后通过 `Open` 继续编辑，不是只能查看的静态图片。

#### 示例 A：Ready/Valid 寄存器切片

展示流水线中的数据传输、下游反压以及缓冲恢复。应用自带此示例，并提供对应 RTL 及周期分析。

![Ready/Valid register slice timing diagram](docs/examples/ready-valid.svg)

- [可编辑工程：ready-valid.timingsketch.json](docs/examples/ready-valid.timingsketch.json)
- [周期及握手分析](REGISTER_SLICE.md) · [参考 RTL](reg_slice.sv)

#### 示例 B：SPI Mode 0，8-bit 传输

CPOL=0、CPHA=0，MSB first，发送 `0xA5`、接收 `0x3C`。使用参考线标出第一个采样沿，并用箭头标明 8 个 SCLK 周期，展示如何制作接口协议文档。

![SPI mode 0, eight-bit timing diagram with sampling reference and timing arrow](docs/examples/spi-mode0.svg)

- [可编辑工程：spi-mode0.timingsketch.json](docs/examples/spi-mode0.timingsketch.json)

这些示例是手工定义的设计时序图，不是 RTL 仿真结果。

### 5. 常用鼠标操作和快捷键

| 操作 / 快捷键 | 功能 |
| --- | --- |
| `D` — Draw | 选择 Toggle、0、1、X 或 Z，点击/拖动画波形；Bus 拖出区间并输入标签 |
| `V` — Select | 矩形选区；双击 Bus 修改标签 |
| `E` — Edge | 拖动数字波形变化点或总线边界 |
| `M` | 重复放置上次选择的标注类型 |
| `Space` + 左键 / 鼠标中键 | 平移画布 |
| `Ctrl` + 滚轮 | 以鼠标附近为中心缩放 |
| `Ctrl+C` / `Ctrl+V` | 复制/粘贴选区；无选区时复制整条信号 |
| `R` / `Ctrl+D` | 批量追加指定次数 / 追加一次相同区间 |
| 选区右下角填充柄 | 向右拖动，预览连续重复 |
| 选区顶部移动柄 / `Alt` + 拖动 | 平移波形块；`Shift` + 拖动强制重新框选 |
| 左右方向键 | 将选区移动一个吸附单位 |
| `Shift` + 左右方向键 | 平移选中整条信号（默认半周期，跟随 Snap） |
| `B` — Fill Bus | 批量填充选中的 Bus 区间 |
| `0` / `1` / `X` / `Z` / `I` | 修改选中的数字波形状态，I 反转 0/1 |
| `Time…` | 在整个时间轴上插入/删除时间，非时钟信号与标注同步移动 |
| `Ctrl+Z` / `Ctrl+Y` | 撤销 / 重做 |
| `Delete` / `Esc` | 删除或清除选中内容 / 取消操作与选区 |
| `F` | 适应窗口 |
| `Ctrl+S` | 保存工程 |

吸附可选择 1、1/2、1/4、1/8 周期；Off 表示最细的 1 tick（1/16 周期），不是浮点时间。

#### 时钟对齐与 Bus 批量填充

- 新建 Clock 默认上升沿位于整数周期，周期 0 即高电平开始。Period、High duty、Edge phase、Edge at phase 控制周期、占空比、边沿相位和上升/下降沿；Period=2 对应二分频。旧工程保留原时钟绘制方式，编辑时钟参数或相位时切换为周期相位对齐。
- 选中信号行后，Shift+左右方向键整体移动 Clock、Digital 或 Bus；步长跟随 Snap（默认半周期）。数字与总线向右移动时保持初始值，向左移动超出零点的内容会被裁掉；时钟相位按周期循环。
- Draw 模式拖出 Bus 区间，或 Select 模式框选后按 B / Fill Bus，选择 Word spacing（整个区间、半周期、整周期），输入：
  - `d1:$` → d1、d2、d3……
  - `D01:$` → D01、D02、D03……（保留补零）
  - `1:$` → 1、2、3……
  - `IDLE` 或 `0xFF` → 固定值；选半周期或整周期时，各字格仍保留独立边界。

自动递增仅识别纯数字或英文字母加数字、并以 :$ 结尾的形式。最后不足一个字格时按选区边界截断，整次操作可撤销。

### 6. 工程保存与正式导出

| 文件 | 用途 | 可继续编辑 |
| --- | --- | --- |
| `*.timingsketch.json` | 保存信号、波形、时间范围及标注 | 是 |
| `*.svg` | 技术文档的矢量图，保留文本元素 | 否 |
| `*.png` | 普通图片，可选 1x、2x、3x、4x | 否 |

**跨电脑继续工作：** 在公司点击 Save 保存 JSON，回家打开 TimingSketch，再点击 Open 载入同一工程即可。工程格式为 v3，兼容旧 v1/v2 文件；撤销历史、选区和视口状态不在工程内。自动恢复仅依赖当前浏览器本地存储，不能代替跨设备的手动保存。

导出面板支持全图、自动裁剪尾部空白、选定时间区间或自定义起止时间。可选黑白/彩色、白色/透明背景，自动移除编辑网格和控制点，保留永久标注。长时间保持相同状态时，请按需要设置自定义导出范围。

### 7. 从源码运行与构建

开发者需要 Node.js 24 或更高版本。普通 HTML 用户不需要这一环境。

```bash
git clone https://github.com/mingfeii/timing-sketch.git
cd timing-sketch
npm install
npm run dev
```

默认访问终端显示的 URL（通常为 `http://127.0.0.1:5173`）。若端口被占用，在 PowerShell 中执行：

```powershell
$env:PORT="5191"
npm.cmd run dev
```

生成单文件离线版：

```bash
npm run build
```

发布产物为 `dist/TimingSketch.html`（可选快捷方式图标 `dist/TimingSketch.ico`）。Windows PowerShell 如果限制 npm 脚本执行，可使用 `npm.cmd` 代替 `npm`。不要手动修改或提交生成的 dist/ 和 node_modules/。

### 8. TODO / 后续计划

- [ ] Time Break：省略长时序中的部分时间，同时保持完整逻辑坐标。
- [ ] 扩展 FIFO、AXI 等可直接加载的协议/接口模板。
- [ ] 完善异步时序编辑、精细边沿调整及快捷操作。
- [ ] 优化超长时序、多信号情况下的渲染性能和画布体验。
- [ ] 完善导出布局与 PNG 大尺寸输出测试。
- [ ] 完善 Playwright 端到端测试、可访问性和跨浏览器验证。

详细阶段计划见 [ROADMAP.md](ROADMAP.md)。现阶段坚持单文件、离线、无需安装，不加入 HDL 仿真、VCD/FSDB 解析或后端服务。

### 9. 开发与维护

源码采用模块化 TypeScript、SVG 和稀疏时间变化点模型（整数 tick）；原生 DOM 负责交互，独立的数据模型、历史记录、渲染器和导出模块便于长期维护。

- [DESIGN.md](DESIGN.md)：架构、数据模型与交互设计。
- [AGENTS.md](AGENTS.md)：人类及 AI 开发者协作约定、源码地图和测试要求。
- [ROADMAP.md](ROADMAP.md)：阶段进展。
- [示例生成脚本](scripts/generate-doc-examples.mjs)：从真实项目数据生成 README 图和 JSON；先执行 `npm run build`，再执行 `node scripts/generate-doc-examples.mjs`。

```bash
npm run typecheck
npm test
npx playwright test --list
npx playwright install chromium
npm run test:e2e
```

单元测试覆盖数据模型、编辑、历史记录、标注及导出；Playwright 用例已编写，完整的浏览器自动化验收仍在推进。已安装 Edge 时，也可在 PowerShell 设置 `$env:PLAYWRIGHT_CHANNEL="msedge"` 后运行 E2E 测试。

---

## English

TimingSketch is a lightweight digital timing diagram editor for FPGA, ASIC and RTL engineers. Use it to sketch RTL designs, explain interface protocols, document pipelines and handshakes, and produce publication-ready diagrams for technical documentation.

Draw waveforms with the mouse instead of typing strings of 0s and 1s. Drafts and formal diagrams share the same editable project. TimingSketch is neither a simulator nor a simulation waveform viewer.

### 1. Download and run

- Try the [online editor](https://mingfeii.github.io/timing-sketch/) once GitHub Pages is deployed.

**End users need just one file: `TimingSketch.html`.**

- Download it from [GitHub Releases](https://github.com/mingfeii/timing-sketch/releases) when a release is available. If no release has been published, build it from source as described below.
- Double-click the HTML file and open it in a modern compatible browser such as Edge or Chrome.
- No Node.js, internet connection, local server or additional dependency is required.
- Share the single file with colleagues via email, USB drive or an internal file share.

An optional `TimingSketch.ico` provides a custom Windows shortcut icon. The application logo and browser favicon are already embedded in the HTML.

### 2. Features

| Feature | Description |
| --- | --- |
| Clock / Digital / Bus | Generated clocks with divider, duty cycle and edge phase; 0/1/X/Z states; bulk bus fill |
| Mouse-first editing | Click to toggle, drag to paint, adjust transitions and bus boundaries |
| Waveform blocks | Multi-signal selection, copy/paste, move and repeat |
| Timeline and canvas | Automatic extension, fixed signal list and timeline, zoom, pan, global time insertion/deletion |
| Snapping | Half-cycle by default; whole, quarter, eighth-cycle and one-tick editing |
| Annotations | Persistent reference lines, text notes and double-ended timing arrows |
| Projects | JSON save/open, local recovery, undo/redo |
| Document export | SVG and 1x–4x PNG, range cropping, color/monochrome, white/transparent background |
| RTL port import | Create signals from common ANSI Verilog/SystemVerilog port declarations |
| Interface | Light and dark themes, collapsible properties panel |

### 3. Quick start

1. **Start a project:** Click `New` for a blank project or `Example` to load the built-in Ready/Valid register-slice example. Save existing work before replacing it.
2. **Add signals:** Use `+ Add` to create Clock, Digital or Bus rows. Select a signal to edit its name or clock parameters in Properties.
3. **Draw waveforms:** Press `D` for Draw mode. Click or drag digital waveforms; drag a bus interval and enter a label such as `0xA5`, `IDLE` or `D0`.
4. **Adjust edges:** Press `E` for Edge mode to drag digital transitions and bus boundaries. The default half-cycle snapping allows placement on either edge of a clock cycle.
5. **Reuse patterns:** Press `V` and drag a rectangular selection over one or more signals. Use `Ctrl+C` / `Ctrl+V` to copy/paste or `R` to append multiple copies. Pasting and repeating replace existing content in the destination interval.
6. **Add annotations:** Open `Mark`, choose a reference line, text note or timing arrow, then click or drag on the canvas. Use Properties for exact time and label editing.
7. **Save or export:** Click `Save` to preserve the editable project, or `Export…` to preview and download a document image.

### 4. Examples

These diagrams are generated by TimingSketch's own SVG export renderer. Download their JSON project files and use `Open` to edit them.

#### Example A — Ready/Valid register slice

A streaming pipeline demonstrating data transfer, downstream backpressure and buffer recovery. This is the built-in example, accompanied by reference RTL and cycle-by-cycle analysis.

![Ready/Valid register slice timing diagram](docs/examples/ready-valid.svg)

- [Editable project: ready-valid.timingsketch.json](docs/examples/ready-valid.timingsketch.json)
- [Cycle analysis (Chinese)](REGISTER_SLICE.md) · [Reference RTL](reg_slice.sv)

#### Example B — SPI mode 0, 8-bit transfer

CPOL=0, CPHA=0, MSB first. Transmit `0xA5` and receive `0x3C`. The reference line identifies the first sampling edge and the arrow marks eight SCLK cycles.

![SPI mode 0, eight-bit timing diagram with sampling reference and timing arrow](docs/examples/spi-mode0.svg)

- [Editable project: spi-mode0.timingsketch.json](docs/examples/spi-mode0.timingsketch.json)

These are manually designed timing diagrams, not RTL simulation results.

### 5. Mouse controls and shortcuts

| Control | Action |
| --- | --- |
| `D` — Draw | Paint Toggle, 0, 1, X or Z; drag bus intervals and enter labels |
| `V` — Select | Select a rectangle; double-click a bus label to edit |
| `E` — Edge | Drag transitions or bus boundaries |
| `M` | Place another marker of the last-used type |
| `Space` + left-drag / middle-drag | Pan the canvas |
| `Ctrl` + mouse wheel | Zoom near the pointer |
| `Ctrl+C` / `Ctrl+V` | Copy/paste intervals, or copy a signal when no interval is selected |
| `R` / `Ctrl+D` | Append multiple copies / one copy of the selected interval |
| Bottom-right fill handle | Drag right to preview repeated intervals |
| Top move handle / `Alt` + drag | Move a waveform block; use `Shift` + drag to force a new selection |
| Left/right arrows | Nudge the selected interval by a snap step |
| `Shift` + left/right | Shift whole selected rows by one snap step (half cycle by default) |
| `B` — Fill Bus | Bulk-fill selected bus intervals |
| `0` / `1` / `X` / `Z` / `I` | Set selected digital states; I inverts 0/1 |
| `Time…` | Insert/delete time globally; non-clock waveforms and markers shift together |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Delete` / `Esc` | Remove or clear selection / cancel an operation or selection |
| `F` | Fit to window |
| `Ctrl+S` | Save project |

Snap settings include 1, 1/2, 1/4 and 1/8 cycles. Off allows one-tick (1/16-cycle) precision rather than arbitrary floating-point time.

#### Clock alignment and bulk bus filling

- New clocks start on a rising edge at cycle 0. Period, High duty, Edge phase and Edge at phase control divider, duty, phase and rising/falling alignment. A period of 2 draws a divide-by-two clock. Legacy clocks retain their waveform until clock properties or phase are edited.
- Shift+left/right shifts whole Clock, Digital or Bus rows by the snap step. Digital/bus rows hold their initial value when delayed and clip at zero when advanced; clock phase wraps modulo its period.
- Drag a bus in Draw mode, or select an interval and press B / Fill Bus. Choose whole interval, half-cycle or full-cycle word spacing:
  - `d1:$` → d1, d2, d3…
  - `D01:$` → D01, D02, D03… (zero padding retained)
  - `1:$` → 1, 2, 3…
  - `IDLE` or `0xFF` → constant label; individual word boundaries remain in spaced modes.

Only decimal numbers or ASCII letter prefixes followed by decimal numbers with the :$ suffix increment. A partial final word is clipped to the selection; the entire operation can be undone.

### 6. Projects and document export

| File | Purpose | Editable in TimingSketch |
| --- | --- | --- |
| `*.timingsketch.json` | Signals, waveforms, duration and annotations | Yes |
| `*.svg` | Vector image for technical documents, retaining text elements | No |
| `*.png` | Raster image at 1x, 2x, 3x or 4x | No |

**Continue on another computer:** Save the JSON project, copy it to the other computer, and open it in TimingSketch. Project format v3 also accepts older v1/v2 files. Undo history, selections and viewport state are not stored in the project. Local recovery depends on the current browser's storage and is not cross-device synchronization.

The export dialog supports the full drawing, trailing-space trimming, a selection or a custom time range, along with color/monochrome and white/transparent backgrounds. Editing guides and handles are omitted while persistent annotations remain. For long holds, choose a custom export range if automatic trimming is too short.

### 7. Run and build from source

Developers need Node.js 24 or newer. This is not required for end users of the standalone HTML.

```bash
git clone https://github.com/mingfeii/timing-sketch.git
cd timing-sketch
npm install
npm run dev
```

Open the URL printed in the terminal (normally `http://127.0.0.1:5173`). If the port is occupied, use PowerShell:

```powershell
$env:PORT="5191"
npm.cmd run dev
```

Build the portable offline application:

```bash
npm run build
```

Distribute `dist/TimingSketch.html` (optionally `dist/TimingSketch.ico` for shortcuts). On Windows, use `npm.cmd` if PowerShell blocks npm scripts. Do not manually edit or commit generated dist/ or node_modules/ files.

### 8. TODO / Roadmap

- [ ] Time Break: visually omit long intervals while preserving logical time coordinates.
- [ ] Additional ready-to-load protocol templates, including FIFO and AXI.
- [ ] Improve asynchronous timing editing, fine edge adjustment and shortcuts.
- [ ] Optimize rendering and canvas interaction for long timelines and many signals.
- [ ] Improve document layout and large PNG export validation.
- [ ] Complete Playwright end-to-end coverage, accessibility and cross-browser validation.

See [ROADMAP.md](ROADMAP.md) for milestones. The current focus remains a single-file, offline, zero-install editor without HDL simulation, VCD/FSDB parsing or backend services.

### 9. Development and maintenance

The source uses modular TypeScript, SVG and sparse integer-tick transitions. Native DOM interactions, an independent project model, history, rendering and export modules keep the project maintainable over time.

- [DESIGN.md](DESIGN.md): architecture, data model and interaction design.
- [AGENTS.md](AGENTS.md): code map, collaboration rules and validation for humans and AI agents.
- [ROADMAP.md](ROADMAP.md): development milestones.
- [Example generation script](scripts/generate-doc-examples.mjs): generate the README diagrams and editable projects from real project data. Run `npm run build` followed by `node scripts/generate-doc-examples.mjs`.

```bash
npm run typecheck
npm test
npx playwright test --list
npx playwright install chromium
npm run test:e2e
```

Unit tests cover the data model, editing, history, annotations and export. Playwright test cases are present, but full automated browser acceptance is still in progress. For installed Edge, set `$env:PLAYWRIGHT_CHANNEL="msedge"` in PowerShell before running the E2E tests.


## 发布 / Publishing

- GitHub Pages: Settings → Pages → Source → GitHub Actions. Pushes to `main` build and deploy the standalone HTML after type and core tests pass.
- GitHub Releases: push a version tag (e.g. `v0.1.0`) to build and publish `TimingSketch.html` and `TimingSketch.ico` as release assets.
