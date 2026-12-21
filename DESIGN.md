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

