# Roadmap

## Phase 1 — 最小可用版本

- [x] 模块化工程、README、DESIGN
- [x] Clock、Digital、Bus，整数稀疏变化点
- [x] 信号列表、时间轴、增删、命名、排序
- [x] Draw / Select / Pan、缩放、Ready/Valid 示例
- [x] 本地运行、核心测试
- [x] 严格 TypeScript 检查（0 diagnostics）；Edge 离线版人工打开并拖绘验证
- [ ] Playwright 自动化浏览器验证（环境限制）

## Phase 2 — 完善编辑体验

- [x] 初版边沿/总线边界拖拽、网格吸附
- [x] 初版画布自动扩展、拖动边缘滚动
- [x] 固定信号列表/时间轴、事务撤销重做
- [x] 信号级复制粘贴与删除
- [ ] 完善边沿控制点、直接插入/删除变化点、选中区间复制粘贴
- [ ] 自由异步绘制体验与自动滚动端到端验证
- [ ] 使用真实 reg_slice RTL 校验示例；增加一页说明握手及停顿推导

## Phase 3 — 文档绘制

- [x] 初版 JSON 保存/读取与自动恢复
- [x] 基础 SVG 全图导出
- [ ] Cursor、Annotation、Arrow、Time Break
- [ ] 草稿/文档预览转换、有效范围计算
- [ ] 高清 PNG、透明/黑白风格配置

## Phase 4 — 测试与优化

- [ ] 浏览器交互、导出渲染、性能压力测试
- [ ] 大范围分段虚拟滚动和密集波形抽稀
- [ ] 可访问性、键盘交互与 UI 精修
- [ ] 评估 React/Vite 迁移和 Tauri 桌面打包


