# TimingSketch 技术设计（Phase 1）

## 目标

以鼠标快速构思 RTL 时序。文档和草稿共享工程数据，不绑定仿真器与 RTL 编译。

## 数据与不变量

内部时间为整数 tick；16 tick = 1 cycle。Project version=1、title、duration（当前画布右边界）、signals。每条 Signal 具有稳定 UUID、name 和判别联合 type。Digital 存 0/1/X/Z 变化点；Bus 存字符串标签变化点；Clock 存 period/high/phase/initial，不存逐周期数据。Clock 从初始电平开始，phase 定义其周期序列开始时刻。

每条变化点序列首项 time=0；严格按 tick 升序；相邻同值合并；同 tick 最后写入覆盖。setRange 按半开区间 [start,end) 写入并恢复 end 原值，不改变区间外含义。moveTransition 将边界限定在相邻点之间。二分查找定位可见变化点和当前值。JSON 加载验证版本、类型、参数及 ID，归一化变化点。

## 编辑与历史

History 对不可变 Project 保存有限快照（最多 100 个历史事务）。begin/preview/commit 让一次 pointerdown→pointerup 只生成一条历史记录；每次预览以拖动前快照重算，避免拖回时留下多余变化。取消拖动恢复原工程；撤销后新编辑会清空 redo。工程扩展与绘制在同一事务。

## 坐标与渲染

x = tick * pixelsPerTick - scrollLeft；y = row * rowHeight - scrollTop。SVG 固定为视口面积，canvas-spacer 提供独立滚动范围。时间轴与左侧列表在独立网格区域中保持固定。只绘制可见信号、可见变化点；网格用合并 path，数字波形用连续 path，Bus 每可见区间一个形状。极密 Clock 用带状表示避免创建数百万边沿。绘制靠近 duration 时按块扩充，已有 tick 不变，时钟/最后电平自然延伸。浏览器原生滚动尺寸存在上限，极端超长时序须进一步采用分段虚拟滚动。

## 交互

Draw：单元切换或指定电平，连续拖动绘制。Select：选信号，在变化点附近约 8px 内拖边沿；双击总线标签。Pan：中键或 Space 临时切换，或使用工具模式。吸附粒度为 16/8/4/1 tick，关闭吸附时保留整数精度。缩放以指针位置对应的 tick 为锚点。属性面板不参与波形坐标；窗口大小变化触发重新渲染。

## 持久化和导出

JSON 有版本号，localStorage 保存每个已完成编辑；导出复用 wave 几何，不包含网格/选择线。当前 SVG 包含完整 duration，采用固定大小与字体，默认白背景。未来加入有效范围裁剪、黑白/透明设置、高清 PNG、参考线和标注独立模型。

## 实现取舍

Phase 1 使用原生 DOM TypeScript，Node 24 的 stripTypeScriptTypes 构建，无运行依赖。类型擦除本身不等于类型检查。严格类型检查已使用 VS Code 内置 TypeScript 编译器 API 通过。待 npm 环境恢复后启用标准 tsc 命令、Playwright 与正式构建工具；核心和渲染纯函数可直接被 React/Vite 复用。进一步拆分应用控制器和事件绑定是 Phase 2 的维护任务。


独立离线构建：scripts/standalone.mjs 将固定的无依赖模块和 CSS 合并成 dist/TimingSketch.html，避免 file:// 模块加载限制。单文件已在 Edge 中人工打开、查看波形和拖动绘制。


## Phase 2 编辑扩展

区间选择采用单信号 ID 与半开时间范围 [start,end)，不写入工程模型。复制区间保存相对时间变化点和持续时间，不依赖源工程，粘贴只允许同类型 Digital 或 Bus。清除区间不改变区间外时间坐标。editor/range.ts 负责类型匹配和工程级编辑。选区、插入光标及边沿控制点属于编辑 overlay，独立于文档导出。边沿命中采用最近距离，吸附后限制在相邻变化点之间；若无合法网格点则保留原边沿。

Bus 绘制在 pointerdown 到标签确认期间维持单个历史事务，预览只扩展画布和显示选区，确认时执行有界 setRange；取消恢复原始工程。Repeat 将源区间截取为相对时间片段，在目标区域一次性建立稀疏变化点并归一化，结束时恢复原值，避免每个副本单独修改历史。限制一次最多 10000 份且最多 200000 个临时变化点。

## Phase 2.2 块编辑

WaveRange 保留稳定的选区行 ID 集合和半开时间范围，BlockClip 使用相对行偏移和相对 tick；Clock 不参与块编辑。目标类型及行位置在修改前完整检查。块移动先截取源快照再清除源区间并粘贴，避免重叠移动破坏源数据。填充柄根据完整副本长度预览，所有操作基于拖拽起始快照，松开时只提交一次历史。时间列插入保持插入点之前的值，删除将结束位置的状态搬到起点；原有 Clock 参数不修改。端口导入为独立轻量解析模块，不引入 HDL 编译器。

选择模式不再命中变化点，Edge 模式才执行 nearestEdge；现有块移动必须命中独立顶部手柄或按 Alt，普通拖动重新框选。填充柄和显式 Shift 强制框选仍保留。

## Phase 3.1 维护和文档导出

当前主程序 main.ts 负责 DOM 与临时交互状态；信号属性组件通过回调发出编辑命令，导出对话框仅读取 Project 快照。renderDocument 生成完整 SVG 和尺寸，PNG 使用同一 SVG 栅格化。时间裁剪不改变工程 duration，自动裁尾仅是启发式建议；持久化仍使用 version 1。后续标注需独立数据模型、版本迁移、全局时间变换和共享渲染，不应直接存储屏幕像素。

维护入口见 AGENTS.md，新增运行时模块时更新 standalone.mjs 的依赖顺序和导出名。

## Phase 3.2 — Persistent markers

- Project v2 adds a separate markers array with stable IDs: cursor and note
  have one integer tick; arrow has two ordered integer ticks. Blank labels use
  automatic captions. The parser accepts v1 by adding an empty marker array.
- core/markers.ts owns marker edits and the absolute timeline transform. An
  insertion shifts points at or after its boundary; deletion clamps swallowed
  points to the boundary, shifts following points and removes collapsed arrows.
  Signal blocks and their clipboard are intentionally separate from markers.
- interaction/marker-gesture.ts converts the snap settings and logical pointer
  coordinates into placement, translation and endpoint resize operations.
  main.ts manages a single History transaction per pointer gesture; the
  original project snapshot is used for preview and the final commit.
- renderer/markers.ts is shared by the scrollable editor and document export.
  Each marker has its own lane, so signal row indices remain unchanged.
  Reference lines span the signals; document cropping excludes marker lanes
  outside the selected time range. Markers are rendered as SVG paths and text,
  not editor overlays or raster images.
- components/marker-properties.ts manages labels and exact tick coordinates
  independently of signal properties. The standalone build registry includes
  all three runtime modules and their dependencies.
- Time Break is deferred: it needs a separate piecewise logical-to-display
  coordinate mapping used consistently by grid, hit testing, and rendering.

## Drafting refinements (project v3)

Clock's optional periodic flag means phase identifies a rising/falling edge
(selected by initial); the waveform extends periodically on both sides of
that phase. Old v1/v2 clocks without the flag retain historical pre-phase hold.
New clocks start high at phase zero. Explicit clock editing enables periodic
alignment. The renderer and exporter share the same clock geometry.

Bus transitions may carry an explicit boundary flag, representing an actual
word boundary even if adjacent labels are identical. This differs from
redundant digital transitions, which still coalesce. Copy, paste, repeat,
time editing and serialization preserve these boundaries. v3 validates the
new metadata while reading v1/v2 projects. core/signal-edits.ts holds bulk
Bus fill and full-row shift; the parser recognizes only decimal sequences
with optional ASCII prefix and :$ suffix. Left shifts clip at zero, while
right shifts hold the original initial value; Clock phase wraps.

Canvas SVG layers separate waveform geometry, markers, selection and mouse
guide. Mouse hover only mutates the guide path. Drag updates are coalesced
to animation frames and repeated identical snapped positions are skipped.
Normalization avoids sorting already ordered input; history compares shared
immutable rows before serializing changed ones.
