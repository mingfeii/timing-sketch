# TimingSketch

面向 FPGA / ASIC / RTL 工程师的离线数字电路时序草图工具。
专注快速鼠标绘图、周期性波形编辑和可用于技术文档的导出，不执行 RTL 仿真。

## 运行

Node.js 24 或更新版本。在仓库根目录运行：

```powershell
npm.cmd install
npm.cmd run dev
```

打开终端打印的本地 URL（默认 http://127.0.0.1:5173）。
端口占用时，可执行 `$env:PORT="5191"; npm.cmd run dev`。
也可以执行 `npm.cmd run build` 后双击 `dist/TimingSketch.html`，无需服务器。
生成物不要手动修改；也不要提交 node_modules 或 dist。

## 当前编辑操作

| 工具/快捷键 | 用途 |
| --- | --- |
| Draw (D) | 数字波形点击或拖拽，默认 Toggle；Bus 点击或拖拽范围后输入标签 |
| Select (V) | 从任意参考线或边沿框选单行/多行时间区间；双击 Bus 标签修改数据 |
| Edge (E) | 专门拖动波形变化沿和 Bus 边界，避免框选时误修改脉宽 |
| Pan / Space | 拖动平移；Ctrl+滚轮以鼠标为中心缩放 |
| Snap | 默认 1/2 cycle，可选整周期、1/4、1/8、Off（1 tick） |
| Ctrl+C / Ctrl+V | 复制、粘贴选区到相同类型的行布局；无选区复制整条信号 |
| R / Ctrl+D | 批量重复 / 追加一份相同波形 |
| 填充柄 | 选区右下角向右拖动，实时预览周期复制 |
| 移动柄 / Alt+拖拽 | 选区顶部控制柄或 Alt+拖选区内部整体移位 |
| Shift+拖拽 | 在 Select 模式强制重新框选（包括控制柄位置） |
| 左右箭头 | 移动选区一个吸附单位；Shift+箭头为整周期 |
| 0、1、X、Z、I | 设选区 Digital 电平，I 反转 0/1 |
| Time… | 全局插入/删除时间列；也可右键时间轴 |
| Add > Import RTL ports… | 批量导入常见 ANSI 端口或信号名；向量为 Bus |
| Ctrl+Z / Ctrl+Y | 撤销/重做；Escape 取消 |
| F | 适应当前画布 |
| New / Open / Save | 本地工程 JSON，新建、读取、保存；localStorage 自动恢复 |

Clock 自动生成、连续运行，不参与多行块移动和时间插入/删除。
区间复制、移动、重复覆盖目标时间内的原数据，区间外保持不变。
RTL 导入不是编译器，不支持复杂接口、宏展开。

## 文档预览与导出

点击顶部 **Export…** 打开预览，选择：

- 时间范围：完整画布、自动裁去尾部空白、选区时间范围、自定义起止周期。
  自动裁剪按最后一个非 Clock 变化点之后保留一周期推断；若需要展示长时间保持状态，请用完整或自定义范围。
- 彩色或黑白，白色或透明背景。
- SVG 保留可编辑文本；PNG 支持 1x 至 4x，过大的图像会提示缩小范围或分辨率。

预览不改变工程或历史，不包含编辑辅助线、选区及控制柄。

## 开发维护

- [AGENTS.md](AGENTS.md)：后续 AI / 人类开发规则、模块地图、验证流程。
- [DESIGN.md](DESIGN.md)：数据及交互设计。
- [ROADMAP.md](ROADMAP.md)：阶段进度。
- [REGISTER_SLICE.md](REGISTER_SLICE.md)：Ready/Valid 示例时序与推导。

```powershell
npm.cmd run typecheck
npm.cmd test
npx.cmd playwright test --list
npm.cmd run test:e2e
```

首次运行浏览器测试需 `npx.cmd playwright install chromium`；
已安装 Edge 时可选 `$env:PLAYWRIGHT_CHANNEL="msedge"; npm.cmd run test:e2e`。
当前开发环境中，浏览器自动化无法启动，端到端用例已建立但尚未实际验证。

现阶段 Waveform、编辑命令、导出、持久化、界面组件使用模块化原生 TypeScript + SVG。
保留严格类型检查与稀疏整数 tick 数据结构；不引入大型框架迁移或后端。

## Phase 3.2 — Timing annotations

- Open **Mark** and select Reference line, Text note, or Timing arrow. Click the
  waveform at a snapped time, or drag horizontally for an arrow.
- Reference lines cross the signal region; notes and arrows use separate lanes
  below the signals. A new marker is selected and the editor returns to Select.
- Press M to place another marker of the last-used type.
- Drag a marker lane to move it, or drag an arrow endpoint to change its duration.
  Select its lane or its label in the left list to edit exact cycle coordinates and
  text in Properties. An empty arrow label automatically shows its interval.
- Delete removes a selected marker; undo/redo covers placement, movement, editing
  and removal. Markers follow global time insertion/deletion.
- JSON v2 includes markers; v1 projects and autosaves can still be opened.
  Document preview, SVG and PNG share the same marker rendering.
- Time Break is not yet implemented.

## Branding and portable release

After running `npm.cmd run build`, copy **dist/TimingSketch.html** to any
supported browser environment. The header logo and tab favicon are embedded:
the HTML has no dependency on the assets directory.

For an optional Windows desktop shortcut, copy `dist/TimingSketch.ico` as
well and choose it in the shortcut's Properties > Change Icon. Windows
Explorer still uses the default browser's icon for ordinary .html files.

The source artwork is in `src/assets/timingsketch.svg`; the corresponding
multi-resolution Windows icon is `src/assets/TimingSketch.ico`.
