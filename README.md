# 倒计时动画 · Countdown Animation

一个**纯前端、零依赖**的倒计时动画页面：深空夜色 + 玻璃卡片 + 滚动数字 + 极光流动 + 跨年烟花。
打开 `index.html` 即可运行，也可以直接托管到 GitHub Pages。

> 当前默认倒计时到 **2027-01-01 00:00（GMT+8）**，标题为「距离 2027 还有」。

## 效果特性

- **滚动数字**：天 / 时 / 分 / 秒逐位上下滚动，只在数字真正变化时播放动画，不会出现空位闪烁
- **动态夜空**：Canvas 实时绘制闪烁星星与偶尔划过的流星
- **极光背景**：两团缓慢漂移的柔光 + 暗角，纯 CSS 实现
- **进度条**：展示「2026 年已走过 xx%」，随时间平滑推进
- **归零庆祝**：倒计时结束自动切换祝福语，并在夜空持续燃放烟花
- **自定义面板**：右下角齿轮可改标题与目标时间，修改保存在浏览器本地
- **URL 参数**：`?target=...&title=...&eyebrow=...` 可临时覆盖配置，方便分享不同场景
- **响应式 & 无障碍**：适配手机竖屏，尊重 `prefers-reduced-motion`

## 快速开始

方式一：直接双击打开 `index.html`。

方式二：起一个本地静态服务器：

```bash
# Python 3
python -m http.server 8080

# 或 Node
npx serve .
```

然后访问 <http://localhost:8080>。

## 自定义

### 1. 改默认配置

编辑 `main.js` 顶部的 `DEFAULTS`：

```js
const DEFAULTS = {
  title: '距离 2027 还有',
  target: '2027-01-01T00:00:00+08:00', // 目标时间（带时区偏移的 ISO 字符串）
  start: '2026-01-01T00:00:00+08:00',  // 进度条起点
  eyebrow: 'COUNTDOWN · 2027',
  zeroTitle: '2027 新年快乐！',
  zeroHint: '倒计时归零，愿新的一年闪闪发光。',
};
```

### 2. 用 URL 参数临时覆盖

```
index.html?target=2027-01-01T00:00:00%2B08:00&title=距离年会还有&eyebrow=ANNUAL MEETING
```

| 参数 | 说明 | 示例 |
| --- | --- | --- |
| `target` | 目标时间，建议带时区偏移 | `2027-01-01T00:00:00+08:00` |
| `title` | 标题文案（最多 40 字） | `距离发布会还有` |
| `eyebrow` | 顶部小标签 | `COUNTDOWN · 2027` |

> URL 中的 `+` 需要写成 `%2B`；`target` 不带时区时按访问者本地时间解释。

### 3. 页面内修改

点击右下角齿轮 → 修改标题 / 目标时间 → 应用。修改会写入 `localStorage`，「恢复默认」可清除。

## 项目结构

```
countdown-animation/
├── index.html   # 页面结构
├── style.css    # 视觉与动画样式
├── main.js      # 倒计时逻辑、Canvas 夜空与烟花、自定义面板
└── README.md
```

## 部署到 GitHub Pages

仓库推送后，在 GitHub 仓库页进入 **Settings → Pages**，Source 选择 `Deploy from a branch`，分支选 `main`、目录选 `/ (root)`，保存后即可通过 `https://<用户名>.github.io/<仓库名>/` 访问。

## License

MIT
