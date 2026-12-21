# Roadmap

## Phase 1 — 最小可用版本

- [x] 模块化工程、README、DESIGN
- [x] Clock、Digital、Bus，整数稀疏变化点
- [x] 信号列表、时间轴、增删、命名、排序
- [x] Draw / Select / Pan、缩放、Ready/Valid 示例
- [x] 本地运行、核心测试
- [x] 严格 TypeScript 检查（0 diagnostics）；Edge 离线版人工打开并拖绘验证
- [ ] Playwright 自动化浏览器验证（环境限制）

## Phase 2.1 — 基础编辑体验

- [x] 初版边沿/总线边界拖拽、网格吸附
- [x] 初版画布自动扩展、拖动边缘滚动
- [x] 固定信号列表/时间轴、事务撤销重做
- [x] 信号级复制粘贴与删除
- [x] 完善边沿控制点、直接插入/删除变化点、选中区间复制粘贴
- [ ] 自由异步绘制体验与自动滚动端到端验证
- [x] 使用真实 reg_slice RTL 校验示例；增加一页说明握手及停顿推导

## Phase 2.2 — 高级草稿编辑

- [x] 默认半周期吸附与参考线/绘制坐标统一
- [x] 多信号矩形选择、匹配类型的块复制粘贴
- [x] 批量重复、填充柄实时预览、选区整体移动和快捷键
- [x] 全局时间列插入删除
- [x] ANSI RTL 端口及信号名快速导入
- [ ] 实际浏览器交互验证及工程使用反馈
- [ ] 常用 SPI/FIFO/AXI 模板和任意异步边沿磁吸（后续优化）

## Phase 3.1 — 正式文档预览与导出

- [x] 工程 JSON 保存、读取与自动恢复（沿用 version 1）
- [x] 独立文档预览；完整、自动裁尾、选区和自定义时间范围
- [x] SVG 矢量导出，黑白/彩色风格，白色/透明背景
- [x] PNG 1x–4x 输出与尺寸保护
- [x] 代码排版、属性与导出视图模块拆分、AI 维护规则
- [ ] 实际浏览器预览与 PNG 下载验证

## Phase 3.2 — 时序标注

- [x] 持久化参考线 Cursor
- [x] 文字 Annotation，双向时间箭头 Arrow
- [x] 模型版本迁移与标注随时间列编辑同步
- [x] 导出包含标注，避免重叠和裁切
- [ ] Time Break，使用独立逻辑时间到展示时间转换

- [ ] Browser validation of marker placement, dragging and export (E2E test added).

## Phase 4 — 测试与优化

- [ ] 浏览器交互、导出渲染、性能压力测试
- [ ] 大范围分段虚拟滚动和密集波形抽稀
- [ ] 可访问性、键盘交互与 UI 精修
- [ ] 评估 React/Vite 迁移和 Tauri 桌面打包



## Drafting refinement — clock alignment, row shift, bus fill

- [x] New clocks default to rising edge at cycle 0; configurable period, duty and edge phase/polarity.
- [x] Shift+Left/Right moves selected whole signal rows by the current snap step.
- [x] Bulk bus filling with half-cycle/full-cycle/whole-interval spacing, fixed labels or decimal sequences.
- [x] Project v3 preserves independent identical bus words and legacy clock semantics on import.
- [x] Separate cached SVG layers, frame-coalesced pointer previews and ordered transition normalization.
- [ ] Browser interaction acceptance and sustained long-timeline performance profiling.
