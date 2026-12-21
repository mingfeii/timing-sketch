# TimingSketch

轻量级、离线的 FPGA / ASIC / RTL 数字时序图草稿编辑器。用鼠标画信号，不需要编写波形字符串，也不执行 RTL 仿真。

## 快速开始

需要 Node.js 24 或更高版本。Phase 1 无运行时依赖，不需要 npm install，即可运行：

```powershell
node scripts/dev.mjs
```

浏览器打开 http://127.0.0.1:5173 。开发服务器仅提供本地静态文件。修改代码后重启服务。也可执行 node scripts/build.mjs 后直接双击 dist/TimingSketch.html，无需服务器。

```powershell
node scripts/build.mjs
node --test tests/core.test.mjs
```

在可连接 npm registry 的环境中，安装可选工具并执行严格类型检查和浏览器测试：

```powershell
npm install
npm run typecheck
npx playwright install chromium
npm run test:e2e
```

## Phase 1 操作方式

- 启动时显示 Ready/Valid 寄存器切片构思示例（非特定 RTL 的仿真结果）。
- Add 添加 Clock / Digital / Bus；点击名称选中，在属性面板重命名或调整 Clock 参数。
- Draw 默认切换单个网格单元，拖动保持按下时确定的电平；可指定 0、1、X、Z。
- Select 拖动数字或总线变化点。双击 Bus 区间修改标签，右键菜单可插入总线标签区间。
- 信号行拖放排序；中键、Pan 或 Space+左键平移；Ctrl+滚轮以鼠标为中心缩放。
- Snap 1、1/2、1/4 周期或关闭网格（仍以 1 tick 为最小精度）。
- Ctrl+Z / Ctrl+Y 撤销重做；Ctrl+C / Ctrl+V 复制整条选中信号；Delete 删除信号。
- New、Open、Save 管理 JSON 本地工程。浏览器 localStorage 自动保存。
- Export SVG 导出整个当前时间范围，非视口截图。默认白底彩色文字矢量图。
- 主题切换、可折叠属性面板、固定时间轴和信号列表。

## 工程结构

- src/core：稀疏变化点与工程模型
- src/editor：历史事务
- src/renderer：SVG 可见区域波形
- src/interaction：时间、吸附、缩放坐标
- src/components：界面结构
- src/persistence：JSON、自动恢复
- src/export：SVG 文档输出
- tests：核心回归与 Playwright 测试

详细设计见 DESIGN.md，阶段计划见 ROADMAP.md。

## 当前环境说明

最初建议 React/Vite/Vitest，但当前构建环境无法访问 npm registry，也限制创建 Git 元数据。因此此版本采用原生 TypeScript DOM 与 SVG、Node 类型擦除静态构建和 Node test runner，保持核心与界面解耦。tsconfig 已启用 strict，已借助 VS Code 内置 TypeScript 6.0.3 编译器 API 完成严格类型检查（0 diagnostics）；核心测试通过，Edge 单文件界面及直接拖绘通过手动验收。Playwright 测试需在可安装工具的环境运行。没有引入后端或外部网络资源。


