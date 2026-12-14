# cptools · 幸运选号

> 双色球 / 大乐透 智能选号与开奖比对工具 —— 一个可离线使用的手机端单机 PWA。

cptools 是一个面向彩民的小工具：基于真实历史开奖数据做冷热号 / 遗漏 / 走势分析，智能生成选号；保存选号记录后自动核对开奖结果、判定奖级与奖金。无需后端服务器，安装到手机主屏幕即可像原生 App 一样使用。

**在线体验**：<https://a622ce6de7ac719fd.app.workbuddy.host/?sharecode=3ZAENUYIG2>（手机浏览器打开后可「添加到主屏幕」）

**Android 安装包**：到 [Releases](https://github.com/JsonTai/cptools/releases) 下载最新版 `cptools-1.0.3.apk` 直接安装（约 0.4 MB，纯离线运行）。iOS 用户请用上面的在线地址「添加到主屏幕」。

**当前版本**：v1.0.3 —— 双色球/大乐透开奖记录中，号码球同一行显示，命中项加金边与勾选。

> ⚠️ **理性购彩提示**：本工具仅供娱乐与号码记录使用，彩票开奖为独立随机事件，任何"分析/选号"策略都无法提高中奖概率。请理性购彩、量力而行，未满 18 周岁禁止购买彩票。

---

## ✨ 功能特性

### 选号
- **四种选号策略**：纯随机 / 偏热号 / 偏冷号 / 均衡
- **带动画的随机选号**：号码球滚动后逐个落定
- **手动调整**：点选号码池自由增删号码
- **大乐透追加投注**标记
- 自动关联**当前在售期号**，并显示**开奖倒计时**

### 分析
- **开奖记录**：最新开奖置顶 + 历史开奖列表（可加载更多）
- **冷热号**：号码出现频率 TOP 排行
- **遗漏值**：当前遗漏与历史最大遗漏
- **走势结构**：奇偶比、大小比、区间分布、和值走势
- **策略回测**：用历史数据滚动模拟各策略表现（仅供参考）

### 记录
- 本地持久化保存选号记录（按彩种筛选）
- 自动/手动**核对开奖**，判定奖级、奖金（含大乐透追加）
- **统计汇总**：总注数、已开奖、中奖注、累计奖金
- **中奖弹窗**：开奖后中奖自动弹出庆祝弹窗（每条只弹一次）
- **导出**：一键复制全部记录到剪贴板备份
- 二次确认删除

### 算奖
- 选择期号 + 输入号码，一键查询中奖情况
- 中奖 / 未中奖两种结果弹窗，展示号码对比与命中标注
- 可将算奖结果一键存入记录

---

## 🧱 技术栈

| 分类 | 技术 |
|---|---|
| 框架 | Vue 3 + TypeScript |
| 构建 | Vite 6 |
| 样式 | Tailwind CSS |
| 离线 / 安装 | PWA（vite-plugin-pwa + Workbox） |
| 数据存储 | localStorage（选号记录本地持久化） |
| 数据获取 | 原生 fetch + 多源故障转移 |
| 移动端 | Android WebView 壳（WebViewAssetLoader，单 Activity，资源内置） |

---

## 📦 目录结构

```
cptools/
├── public/                 # 静态资源与 PWA 图标
├── src/
│   ├── components/         # 视图与组件
│   │   ├── PickerView.vue      # 选号页
│   │   ├── AnalysisView.vue    # 分析页（含回测）
│   │   ├── RecordsView.vue     # 记录页
│   │   ├── RulesView.vue       # 规则页
│   │   ├── CalculatorView.vue  # 算奖工具
│   │   ├── CalcResultDialog.vue# 算奖结果弹窗
│   │   ├── WinCelebration.vue  # 中奖庆祝弹窗
│   │   └── LotteryBall.vue     # 号码球
│   ├── lib/
│   │   ├── prize.ts        # 奖级判定引擎
│   │   ├── analysis.ts     # 数据分析 + 加权选号 + 回测
│   │   ├── datasource.ts   # 数据获取 + 多源容灾 + 期号推算
│   │   └── storage.ts      # 本地存储
│   ├── data/history.json   # 内置历史开奖快照（离线兜底）
│   ├── types.ts
│   ├── App.vue
│   └── main.ts
├── android/                 # Android WebView 壳工程
│   ├── app/src/main/java/com/jsontai/cptools/MainActivity.java
│   └── app/src/main/res/        # 图标、主题、应用名
├── scripts/build-apk.sh     # 一键构建 APK
├── vite.config.ts          # PWA 配置
└── package.json
```

---

## 🚀 使用说明

### 本地开发

```bash
# 安装依赖
npm install

# 开发模式（局域网可访问）
npm run dev

# 生产构建
npm run build

# 本地预览构建产物
npm run preview
```

构建产物在 `dist/` 目录，为纯静态文件，可部署到任意静态托管（GitHub Pages / Vercel / Netlify / 对象存储等）。

### 手机安装（PWA）

1. 将 `dist/` 部署到 **HTTPS** 地址（PWA 安装要求 HTTPS）
2. 用手机浏览器（Android Chrome 推荐）打开链接
3. 浏览器菜单选择「**添加到主屏幕**」
4. 之后即可像 App 一样全屏打开，**离线也能选号与分析**

### 基本流程

1. **选号**：选择彩种与策略 → 生成号码 → 可手动调整 → 保存到记录
2. **分析**：查看开奖记录、冷热号、遗漏、走势，或用回测了解各策略
3. **记录**：开奖后点「查开奖」核对中奖；中奖自动弹窗提醒
4. **规则**：查看各奖级规则，或用「算奖工具」查询任意往期号码的中奖情况

---

## 📱 打包 Android APK

APK 是**单 Activity + WebView** 的壳，前端构建产物直接打进 `assets`，通过 `WebViewAssetLoader` 映射为 https 源。因此安装后**完全离线可用**，也不需要任何服务器。

### 环境要求

- JDK 17+
- Android SDK（`platforms;android-34`、`build-tools;34.0.0`），设置 `ANDROID_HOME`
- 首次构建 Gradle 会自动下载依赖

### 一键构建

```bash
# Debug 版（自动用 debug 证书签名，可直接安装）
npm run build:apk

# Release 版（需要自己的 keystore）
export RELEASE_STORE_FILE=/绝对路径/cptools-release.keystore
export RELEASE_STORE_PASSWORD=你的密码
export RELEASE_KEY_ALIAS=cptools
export RELEASE_KEY_PASSWORD=你的密钥密码
npm run build:apk:release
```

没有 keystore 时先生成一个：

```bash
keytool -genkeypair -v -keystore cptools-release.keystore -alias cptools \
  -keyalg RSA -keysize 2048 -validity 10950
```

> ⚠️ keystore 是应用身份的凭证，**丢失后将无法覆盖安装升级**，请自行妥善保管，且不要提交到仓库（已在 `.gitignore` 中排除）。

产物路径：`android/app/build/outputs/apk/release/app-release.apk`

### 安装

1. 把 APK 传到手机（微信文件传输 / 数据线 / 网盘均可）
2. 点击安装，首次需允许「安装未知来源应用」
3. 应用名显示为「幸运选号」，固定竖屏，支持 Android 7.0 及以上（建议 8.0+）

### 与网页版的差异

| 项 | 网页版（PWA） | APK |
|---|---|---|
| 安装方式 | 浏览器「添加到主屏幕」 | 直接安装 APK |
| 离线 | Service Worker 缓存 | 资源内置，天然离线 |
| 联网 | 需要 | 仅更新开奖数据时需要（失败自动用内置快照） |
| 返回键 | 浏览器手势 | 非选号页先回选号页，再按退出 |
| 更新 | 打开即自动更新 | 需重新安装新版本 APK |

---

## 📡 数据来源

应用启动时联网增量拉取最新开奖数据，失败时自动降级为内置快照（`src/data/history.json`，含各彩种 600 期历史）。

数据源按优先级**多路故障转移**，单个接口失效不影响使用：

- **双色球**：实时数据集 → 实时镜像 → 开奖库 → 开奖库镜像/备源 → 中彩网官方接口
- **大乐透**：体彩官方接口 → 开奖库 → 开奖库镜像/备源

所有数据均来自公开开奖信息。**开奖结果以中国福利彩票 / 中国体育彩票官方公告为准。**

---

## 📝 更新日志

### v1.0.3（当前版本）
- 开奖记录号码球显示优化：**我的号码保持原本红球/蓝球颜色**，命中只加金色描边 + 右上角勾选角标
- 开奖号码改为**小一号红篮球**，不再整颗变金色，且强制一行显示
- 收紧间距，避免小屏上号码行横向溢出
- 说明：曾尝试「蓝球换到下一行」的方案，经效果图确认后**未采用**，代码与已发布版本保持一致

### v1.0.2
- 修复开奖倒计时：原先把开奖时刻算成开奖日 `00:00`，少算约 21 小时；现对齐到真实开奖时刻 **21:15**
- 保存选号记录的日期改用本地日期，避免 `toISOString()` 的 UTC 偏移导致日期错一天

### v1.0.1
- 开奖后**逐球标记命中号码**：我的号码金边 + 勾选，开奖号码同色呼应，并显示红球/蓝球（前区/后区）命中统计
- 兼容历史记录：旧版本保存的记录会从开奖文本中解析出号码，升级后无需重新查奖也能标记

### v1.0.0
- 首个版本：双色球 / 大乐透选号、走势分析、记录核对、算奖工具、Android APK

---

## ⚠️ 已知限制

1. 内置快照有更新时间，长期不联网分析数据会略微滞后（联网打开会自动更新）。
2. 浮动奖（一、二等奖）金额随奖池浮动，取决于数据源是否提供当期奖金明细；无明细时显示"以官方公告为准"。
3. 本工具不提供任何购彩、代购服务，也不保证任何中奖结果。
4. Android 安装包为自签名版本，未上架任何应用商店；后续升级须用**同一个 keystore** 签名，否则无法覆盖安装。

---

## 📄 许可

[MIT](./LICENSE)
