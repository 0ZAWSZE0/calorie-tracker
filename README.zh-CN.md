# 每日热量记录 Calorie Tracker（React Native + Expo）

[English](./README.md) | **简体中文**

一款基于 **React Native**、**Expo Router** 与 **TypeScript** 构建的跨平台（**iOS、Android 与 Web**）移动端热量记录、营养日历与体重管理应用。

## 产品界面与实时功能展示

以下为直接从生产版 Expo Web 导出包自动截取的移动端高清实时截图（`390×844` @ 2×，运行 `npm run screenshots` 一键更新）：

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/01-today-light.png" width="200" alt="今日页（浅色模式）" /><br />
      <strong>今日（浅色）</strong><br />
      <sub>热量预算圆环、训练/休息日循环、习惯条与分组餐次</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/02-today-dark.png" width="200" alt="今日页（深色模式与自适应校准提醒）" /><br />
      <strong>今日（深色）</strong><br />
      <sub>跟随系统/深色主题与每周自适应 TDEE 校准横幅</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/03-quick-log.png" width="200" alt="离线快速解析批量记录" /><br />
      <strong>快速解析批量记</strong><br />
      <sub>离线多食材一键解析，含宏量、膳食纤维与钠</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/04-food-library.png" width="200" alt="中式食物库与 GI 徽章" /><br />
      <strong>常见食物库</strong><br />
      <sub>151+ 双语食物、GI 与蛋白密度徽章、自定义食谱</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/05-calendar.png" width="200" alt="月度营养日历" /><br />
      <strong>营养日历</strong><br />
      <sub>无焦虑 ±10% 琥珀色缓冲、连续打卡与当日明细</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/06-weight-trend.png" width="200" alt="体重趋势与目标达成预测" /><br />
      <strong>体重趋势</strong><br />
      <sub>EMA 趋势线、目标体重虚线与一键记体重</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/07-plan-adaptive.png" width="200" alt="规划与自适应 TDEE" /><br />
      <strong>规划与自适应</strong><br />
      <sub>BMR/TDEE 规划、校准进度条及单位/主题切换</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/zh-CN/08-onboarding.png" width="200" alt="5 步新用户双语引导" /><br />
      <strong>新用户引导</strong><br />
      <sub>5 步向导、目标达成日期揭晓与延后登录</sub>
    </td>
  </tr>
</table>

> 每次推送均会执行 `npm run screenshots:check` 校验截图完整性与 `docs/screenshots/manifest.json` 哈希；正式发布时强制要求截图版本与发布标签一致。随时可运行 `npm run screenshots` 或手动触发 `.github/workflows/screenshots.yml` 更新截图。

## 技术栈

- **跨平台框架：** React Native `0.88` + Expo SDK `58` + Expo Router（`src/app/`）
- **开发语言：** TypeScript（`strict: true`）
- **主题与单位：** 跟随系统 / 浅色 / 深色模式（`ThemeContext`）+ 公制（`kg/cm/ml`）/ 英制（`lb/ft/in/fl oz`）显示换算（`src/lib/units.ts`，底层存储统一保持公制）
- **本地持久化：** iOS / Android 端采用 `expo-sqlite`（12 张规范化表 + 从旧版 `AsyncStorage` 自动一次性迁移），Web 端平滑回退至 `AsyncStorage`（`src/lib/localStore.*.ts`）
- **图表与图标：** `react-native-svg` + `@expo/vector-icons`（`Ionicons`）
- **国际化：** `expo-localization` + 英文（`en`）与简体中文（`zh-CN`）双语词典

## 核心功能

- **今日（`src/app/(tabs)/index.tsx`）：**
  - 顶部吸顶日期切换栏（`‹` / 交互式 `DatePickerModal` / `›` / `今天`，上限锁定为今天）+ 紧凑型 SVG **热量预算圆环**（`CalorieRing`：`目标 − 饮食 + 运动 = 净摄入`，支持显式 `eatBackExerciseCalories` 开关且默认关闭，支持 **`kcal ⇄ P` 双视图切换**，超出 `+10%` 内呈温和琥珀色缓冲，超过 `+10%` 才显示红色）+ **休息日 / 训练日宏量循环**切换及三大营养素进度条（含可选膳食纤维与钠）
  - **每周自适应 TDEE 校准提醒横幅**（可忽略）与跨零点 `todayISO` 实时刷新
  - **单行习惯条**（`饮水` 含一键 `+250` 与公英制显示、`运动` 项数与时长预设 `自动/15/30/45/60m`、`断食` 支持开始时间回溯微调、`放弃` 与历史记录），点击后通过底部抽屉 `SheetModal` 展开完整控件（`WaterTrackerCard`、`ExerciseCard`、`FastingCard`）
  - **单行快捷操作栏**（`记一餐` 抽屉 `AddMealModal` 将收藏/最近置顶至输入框上方，含**离线多食材智能解析栏**与未匹配片段一键回填芯片、**151 种中式饮食食物库** `FoodLibraryModal` 含 **GI 升糖指数徽章**及参考纤维/钠、**自定义食物与多食材食谱计算器** `CustomFoodModal` 支持完整编辑、**常用套餐** `MealCombosModal` 支持按项勾选保存与行内重命名及**复制昨日** `CopyYesterdayModal`）
  - **分组饮食卡片**（`早餐`、`午餐`、`晚餐`、`加餐`），支持按餐次 `+` 添加、**原位编辑**（`MealEditorModal`，含份量缩放、`再记一份`、删除二次确认与撤销提示条）与收藏星标切换（`★`/`☆`）
- **日历（`src/app/(tabs)/calendar.tsx`）：**
  - 紧凑单屏布局，将月份切换器与 **单行 4 项统计条**（`记录`、`达标`、`日均`、`连续`）合并呈现，未来日期锁定至今天
  - 无焦虑色阶日历网格（绿色`达标`、琥珀色`接近目标 ±10%`、红色`超标 >10%`、`未记录`），基于每日 `goalByDate` 历史目标快照与统一运动预算口径，并附紧凑**当日明细**卡片可一键跳转至**今日**
- **体重（`src/app/(tabs)/weight.tsx`）：**
  - 分段切换为 **`趋势`**（交互式 `react-native-svg` 折线图，支持 `7 天` / `30 天` / `全部`、**一键 `+ 记录` 体重弹窗**、`线性插值 EMA 趋势线`、`目标体重虚线`、可折叠**目标体重与预计达成日期**含实测趋势回退算法，以及 **7 日洞察 + 无焦虑琥珀色热量银行** `WeeklyInsightCard`）、**`围度`**（`MeasurementsView` —— 记录腰围、臀围、胸围、大腿围、臂围与体脂率，搭配 `DatePickerModal` 并展示相对首次记录的变化差值）与 **`记录`**（添加/编辑体重表单与历史明细）
- **计划（`src/app/(tabs)/plan.tsx`）：**
  - 分段切换为 **`目标`**（紧凑**智能热量规划**摘要 + 体重偏差 ≥1 kg 时一键同步提示 + 可折叠 `修改档案` 与活动/目标标签组、**自适应 TDEE 校准** `AdaptiveTdeeCard` 含 `{days}/7` 进度条与目标方向推断、运动消耗计入开关、自定义热量与饮水目标、**外观主题（`系统/浅色/深色`）**及**单位制（`公制/英制`）**）、**`账号`**（`CloudSyncCard` —— 可选 Supabase 邮箱登录与 12 张规范化 Postgres 表云端同步，严格 owner-only RLS）与 **`数据`**（**JSON 与 CSV 备份导出/导入** `BackupModal`、**应用更新检查** `UpdateCheckCard` 融合 `expo-updates` OTA 与远程版本检测，以及 21 天演示数据管理）

## 产品路线图（已实现 vs. 未实现）

### 产品功能

#### 已实现
- [x] **核心每日热量记录与多语言支持** — 按餐次（`早餐`、`午餐`、`晚餐`、`加餐`）记录饮食，含进度展示、日期切换、英文（`en`）/ 简体中文（`zh-CN`）双语切换及 21 天演示数据。
- [x] **智能热量规划器** — 自动计算 BMR/TDEE，支持减脂/维持/增肌目标预设与安全热量下限。
- [x] **每日体重记录与趋势图** — 支持 `7 天` / `30 天` / `全部` 筛选、`趋势` 页一键 `+ 记录` 弹窗、区间变化与均值统计，以及交互式 `react-native-svg` 折线图。
- [x] **每日营养摄入日历 + `goalByDate` 历史快照（`P0`）** — 月度色阶达标网格、连续记录天数、月度均值、点击查看当日明细、未来日期上限锁定及历史目标快照。
- [x] **最近记录与星标收藏食物（`P0`）** — 饮食条目支持收藏切换，`QuickFoodChips` 置顶于手动输入框上方，优先显示 `★` 收藏与去重最近食物。
- [x] **原位编辑饮食条目（`P0`）** — 点击任意已记录条目即可在 `MealEditorModal` 中修改名称、热量、餐次、宏量营养素、快捷缩放份量（`0.5× / 1.5× / 2×`）、再记一份或删除（含二次确认与撤销提示条）。
- [x] **复制昨日饮食（`P0`）** — 一键复制全部或通过 `CopyYesterdayModal` 按餐次筛选、去重勾选复制。
- [x] **内置中式饮食热量数据库（`151` 种食物，`P1`）** — 中英双语 + **拼音搜索**（`src/lib/foodDatabase.ts`），覆盖 6 大类（`主食谷薯`、`优质蛋白`、`蔬菜菌菇`、`水果`、`家常菜肴`、`坚果饮品调料`），标注**生/熟状态**与数据来源（**《中国食物成分表（标准版 第6版）》 `CFCT-6`**、**`USDA`** 与 **`EST-DISH`** 菜品估算），补齐**每 `100 g` 参考膳食纤维与钠**，支持 `0.5×–2×` 倍数、**`100 g` 标准表视图**与**自定义 `g/ml` 换算**。
- [x] **可选三大营养素追踪（`P1`）** — 在 `计划` 页生成蛋白质/碳水/脂肪建议目标，`今日` 页展示进度条，记录与编辑抽屉支持选填克数。
- [x] **JSON 与 CSV 备份导出/导入（`P1`）** — 导出完整 JSON 备份或饮食/体重 CSV（支持分享与 Web 下载），并在 `BackupModal` 中校验与恢复粘贴的 JSON 备份。
- [x] **热量 × 体重 7 日洞察卡片（`P2`）** — 结合近 7 日平均摄入与体重趋势给出目标感知反馈（主入口位于 `体重 → 趋势`）。
- [x] **饮水打卡** — 轻量快捷饮水记录（`-250 / +250 / +500 ml`、公英制显示、重置、杯数与进度条），支持在 `计划` 页自定义饮水目标。
- [x] **热量预算圆环与运动消耗追踪** — SVG 圆环预算（`目标 − 饮食 + 运动`，受显式 `eatBackExerciseCalories` 开关控制）及 `ExerciseCard`（按最新体重换算预设运动、时长快捷选择 `自动/15/30/45/60m` 与自定义运动）。
- [x] **份量倍数缩放（`0.5× / 1× / 1.5× / 2×`）** — 在 `FoodLibraryModal` 中实时换算热量与营养素后填入或快速添加。
- [x] **常用套餐（Saved Meal Combos）** — 支持按条勾选保存当日饮食、行内重命名及通过 `MealCombosModal` 一键记录。
- [x] **目标体重预计达成、插值趋势线与目标线** — 对未称重日线性插值后计算 EMA 趋势线，绘制目标虚线与约 `7700 kcal/kg` 的预计达成日期（支持实测趋势回退）。
- [x] **自适应 TDEE 校准** — 综合 14–21 天摄入记录与趋势体重变化，动态校准消耗、`计划` 页显示 `{days}/7` 进度条，并在 `今日` 页弹出可忽略的每周校准提醒横幅。
- [x] **间歇性断食计时器（`14:10 / 16:8 / 18:6 / 20:4`）** — 实时进度、开始时间微调（`-2h` 至 `+15m`）、`放弃` 本次、预计结束时间及近期历史记录。
- [x] **7 日热量银行** — 在 `WeeklyInsightCard` 中追踪净摄入与已记录日总预算差额，采用无焦虑琥珀色状态提示。
- [x] **紧凑渐进式布局重构** — 通过共享底部抽屉（`SheetModal`、`AddMealModal`）、3 格习惯条、分组餐次卡片、单屏日历及 `体重`（`趋势 / 围度 / 记录`）/`计划`（`目标 / 账号 / 数据`）分段标签重构全部 4 个主界面。
- [x] **应用更新检查器（`expo-updates` + 远程版本检测）** — `Plan → 数据` 内置 `UpdateCheckCard` 与 `UpdateProvider` 自动检查（启动与回前台触发，6 小时冷却），仅**重大版本更新（`MAJOR`）**弹出 `MajorUpdateModal`，次版本/补丁/OTA 保持静默（`src/lib/appUpdates.ts`、`src/lib/updateChecker.ts`、`src/context/UpdateContext.tsx`）。
- [x] **NoGymLab 体验启发增强** — `CalorieRing` `kcal ⇄ P` 双视图切换、食物库 `g/100kcal` 蛋白密度徽章、三餐热量分布条、新增/删除/套餐/复制 6 秒 `撤销` 提示条、`AddMealModal` 实时宏量热量校验、日历 `±10%` 达标率 KPI 及 `ShareDayModal` 日报分享卡片（Web 端支持 `data:` URL PNG 导出）。
- [x] **竞品调研 Tier 1 升级 + 可选膳食纤维与钠** — 无焦虑 `±10%` 琥珀缓冲色（`CalorieRing`、`日历`）、**训练日 / 休息日宏量循环**（`dayModeByDate`）、**离线快速解析栏**（`src/lib/quickParse.ts`）、**自定义食物与多食材食谱计算器**（`src/lib/customFoods.ts`、`CustomFoodModal`）、**身体围度追踪**（`体重 → 围度`、`src/lib/measurements.ts`、`MeasurementsView`）、**GI 升糖指数徽章**（基于 `WS/T 652—2019` 与《中国食物成分表》第6版，`src/lib/foodMeta.ts`），以及**可选膳食纤维（`g`）与钠（`mg`，对比 WHO `2,000 mg` 上限）**追踪与 CSV/云端同步。
- [x] **5 步新用户引导流程（`v1.2.0`）** — 中英双语引导向导（`src/app/onboarding.tsx`），含 `EN / 中文` 切换、目标与身体数据校验、目标体重方向温和提示、饮水目标智能建议（约 `30 ml/kg`）、可选今日设为训练日、`CalorieRing` 专属计划揭晓与预计达成日期、可选云端登录/注册、`今日` 首餐引导卡及 `计划 → 目标` 重新运行入口。
- [x] **Phase 1 核心逻辑与日常记录提速升级** — 统一运动消耗计入开关（`eatBackExerciseCalories`）、手动改目标保留 `plannedGoalType`、蛋白质目标与 MET 估算采用最新记录体重、`计划` 页一键同步最新体重、全部 151 种内置食物与自定义食物补齐纤维/钠（`0004` 迁移）、快速解析未匹配片段一键回填、自定义食物/食谱编辑、套餐按项保存与重命名、运动时长快捷预设、跨零点刷新及点击遮罩关闭弹窗。
- [x] **Phase 2A 深色模式、公英制单位与交互体验升级** — 系统 / 浅色 / 深色模式（`ThemeContext`）、公英制单位切换（`src/lib/units.ts`，底层存储统一公制）、交互式 `DatePickerModal`、`趋势` 页一键 `+ 记录` 体重弹窗、每周自适应 TDEE 校准提醒横幅与 `{days}/7` 进度条，以及断食开始时间回溯、`放弃` 与历史记录持久化（`0005` 迁移）。
- [x] **自动化实时截图展示流水线** — 零新增依赖的 CDP 截图脚本（`scripts/screenshots.mjs`），从生产版 Expo Web 导出包自动生成 16 张中英双语高清截图与 `manifest.json`，并接入 CI、发布流程与单元测试。

#### 暂未实现
- [ ] **Phase 2B 原生体验增强** — 本地用餐与断食提醒（`expo-notifications`）、原生端分享卡片 PNG 截图与原生文件备份保存/选择。

### 商业化架构与移动端方向

#### 已实现
- [x] **跨平台移动端前端（React Native + Expo + TypeScript）** — 已从早期原生 Web 原型迁移至 Expo SDK `58`、Expo Router、严格 TypeScript、`AsyncStorage` 及 Web / Android 实时调试。
- [x] **用户账号与云端同步（`Supabase`）** — 已部署 Postgres 项目（`ap-southeast-1`），包含 12 张规范化数据表与严格 owner-only RLS 策略（`supabase/migrations/0001`–`0005`），集成 `@supabase/supabase-js`（`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`）、邮箱密码认证与安全的先 upsert 后清理同步（`CloudSyncCard`），覆盖饮食（含 `fiber_g` / `sodium_mg`）、自定义食物/食谱、身体围度、训练/休息日模式、运动预算开关、单位/主题偏好、断食历史与校准时间戳。
- [x] **离线优先本地 SQLite 与自动同步引擎** — 在 iOS / Android 端落地 12 张规范化 `expo-sqlite` 表（含一次性旧版 `AsyncStorage` 迁移及 Web 回退），接入 `SyncProvider` 自动同步（编辑防抖 `2.5s`、登录/启动、回前台与联网恢复）、`updated_at` 触发器（`0003_add_sync_updated_at.sql`）以及支持增删改保护的确定性三方冲突合并引擎（`src/lib/localStore.*.ts`、`src/lib/syncEngine.ts`、`src/context/SyncContext.tsx`）。

#### 暂未实现
- [ ] **条码扫描与外部食物库 / AI 识别** — 相机扫码查询（Open Food Facts / USDA / 本地化食品 API）及 AI 拍照/语音/自然语言估算。
- [ ] **原生健康接口与消息提醒** — 接入 Apple HealthKit / Google Health Connect，以及本地用餐提醒与推送通知。
- [ ] **订阅付费与商店发布流水线** — 内购订阅（`RevenueCat` / Apple IAP / Google Play Billing）与 Expo EAS 生产构建及 App Store / Google Play 上架。

## 项目结构

- `src/app/` — Expo Router 路由布局、4 个底部导航主页面与 5 步引导页（`onboarding.tsx`）
- `src/components/` — 可复用移动端组件（`SheetModal`、`DatePickerModal`、`AddMealModal`、`CustomFoodModal`、`MeasurementsView`、`ShareDayModal`、`MajorUpdateModal`、`CalorieRing`、`DateBar`、`QuickFoodChips`、`CopyYesterdayModal`、`FoodLibraryModal`、`MealCombosModal`、`MealEditorModal`、`BackupModal`、`CloudSyncCard`、`UpdateCheckCard`、`WaterTrackerCard`、`ExerciseCard`、`FastingCard`、`AdaptiveTdeeCard`、`WeeklyInsightCard`、`WeightTrendChart`、`LanguageToggle`）
- `src/context/` — `ThemeContext`、`TrackerContext`、`SyncContext` 与 `UpdateContext`
- `src/lib/` — 纯 TypeScript 领域模块（`i18n.ts`、`units.ts`、`planner.ts`、`adaptiveTdee.ts`、`macros.ts`、`water.ts`、`exercise.ts`、`fasting.ts`、`mealTemplates.ts`、`insights.ts`、`foodDatabase.ts`、`foodLibrary.ts`、`foodMeta.ts`、`quickParse.ts`、`customFoods.ts`、`measurements.ts`、`backup.ts`、`appUpdates.ts`、`updateChecker.ts`、`supabase.ts`、`cloudSync.ts`、`syncEngine.ts`、`localStore.*.ts`、`weight.ts`、`calendar.ts`、`recents.ts`、`copyMeals.ts`、`sampleData.ts`、`storage.ts`、`date.ts`）
- `supabase/migrations/` — 版本化 Postgres 表结构与 RLS 迁移脚本（`0001`–`0005`）
- `docs/screenshots/` — 自动化中英双语移动端展示截图（`en/`、`zh-CN/`）与 `manifest.json`
- `scripts/` — 版本号校验、发布说明提取与自动化截图脚本（`version.mjs`、`release-notes.mjs`、`screenshots.mjs`）
- `CHANGELOG.md` — 面向用户的版本更新日志（Keep a Changelog + SemVer），发布时自动写入 GitHub Release
- `tests/` — 自动化领域与工具链单元测试（`npm test`）

## 本地运行

```powershell
npm install
npm run start     # 使用 Expo Go 扫码预览（iOS / Android）
npm run web       # 在桌面/移动浏览器中预览
npm run android   # 在 Android 模拟器或真机上启动
```

## 验证命令

```powershell
npm run version:check
npm run release:notes:check
npm run screenshots:check
npm run screenshots        # 重新生成全部 16 张实时移动端截图与 manifest.json
npm run typecheck
npm test
npx expo-doctor
```

## Git 工作流、版本管理与自动发布

- **`development`** — 日常开发默认分支。通过验证的改动默认自动提交并推送至此分支。
- **`main`** — 稳定发布分支，仅在发布时从 `development` 合并/快进更新。
- **`web-prototype`** — 早期原生 HTML/CSS/JS 原型归档分支（只读）。
- **持续集成（`.github/workflows/ci.yml`）** — 向 `development` 与 `main` 推送或发起 PR 时，自动执行 `npm run version:check`、`npm run screenshots:check`、`npm run typecheck` 与 `npm test`。
- **截图自动更新（`.github/workflows/screenshots.yml`）** — 支持手动触发（`workflow_dispatch`），在无头 Chromium 中导出生产版 Expo Web 并重截全部 16 张双语高清截图，执行 `--strict-version` 校验、上传构建产物，并可自动将 `docs/screenshots/` 提交回当前分支。
- **语义化版本与自动发布（`.github/workflows/release.yml`）** — 使用 `npm run version:bump <major|minor|patch|X.Y.Z>` 同步更新 `package.json`、`app.json` 与 `package-lock.json`，并自动将 `CHANGELOG.md` 中 `## [Unreleased]` 的更新日志归档到新版本标题下（发版前请先运行 `npm run screenshots` 更新截图）。将改动合并到 `main` 后推送对应的 `vX.Y.Z` 标签（或通过 `workflow_dispatch` 手动补发），GitHub Actions 会自动校验标签、截图 manifest 版本一致性、发布说明与全部测试，并并行构建 **`calorie-tracker-vX.Y.Z-android.apk`**（`ubuntu-latest`，默认 debug 签名可直接侧载）与 **`calorie-tracker-vX.Y.Z-ios-unsigned.ipa`**（`macos-latest`，未签名包，需使用 AltStore / Sideloadly 等工具重签安装），随后将安装包与从 `CHANGELOG.md` 提取的发布说明一并发布至 GitHub Release（对接应用内更新检查器；**`MAJOR`** 主版本升级会触发 `MajorUpdateModal` 弹窗提醒）。如需在发布包中启用 Supabase 云端同步，请在 GitHub Secrets/Variables 中配置 `EXPO_PUBLIC_SUPABASE_URL` 与 `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`。

> 面向 AI 编程代理的仓库协作规范详见 `AGENTS.md`。
