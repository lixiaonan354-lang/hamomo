# How to read a Hamomo report · 灰测判分说明

[中文说明](#如何读懂灰测报告) · [Scoring rules](../packages/shared/src/simulator/readiness.ts) · [Regression tests](../packages/shared/src/simulator/impartial.test.ts)

## Start with coverage

| Run                                    | What the result can support                                                      | Overall score     |
| -------------------------------------- | -------------------------------------------------------------------------------- | ----------------- |
| Static showcase or demo preset         | A fictional scenario, synthetic requests and projected persona feedback          | Illustrative only |
| Public site or read-only browser check | Recorded loads, steps, timings and findings for the pages reached                | Withheld          |
| API only                               | Success and timings of submitted endpoints, plus any eligible local load samples | Withheld          |
| HTML, ZIP or image                     | Local prototype checks or pixel statistics within the recording limits           | Withheld          |
| Interactive loopback run               | Browser observations and bounded local HTTP measurements                         | Conditional       |

A real baseline needs a completed run. Each planned browser profile must produce exactly one completed audit with a successful main-document response, content, a completed load event, positive load and paint times, layout shift, long-task and UI-state data. At least one recorded click must change the supported control's state or the URL fragment. At least one local load request must succeed and the failed-request count must be known. Blank pages, incomplete records and missing browsers do not earn points. A click on its own says nothing about a successful purchase, login or other business outcome.

Older saved audits can still show their recorded timings. Missing HTTP status and unavailable measurements stay unknown. The report uses a dash for an untested interaction and JSON `null` for withheld overall and component scores. Report format 2 includes `mission.scoringBasis`, `verdict.coverage` and `browserRuns`. A local synthetic cohort may contain 10,000 profiles while only a handful of Chromium contexts actually ran. They emulate device classes. Capacity, physical-device behavior and human opinion require separate evidence.

Public browser runs can flag a wait timeout or an excluded visual resource. The notice describes the test's limits. It does not add a defect or change a score. A masked screenshot can still show the page at that instant. A later capture is offered separately when available. Browser timing comes from the navigation record, independent of how long the inspector waited for an image.

## Reproduce a qualified score

1. Engineering starts at 100. For each unique open finding plan, subtract 12, 6, 3 or 1 for blocker, high, medium or polish. Experience findings use 40% of that deduction. Subtract up to 12 for latency, `max(0, (peak P95 ms − 650) / 180)`, and up to 12 for errors, `95 × peak error fraction`. Each penalty is capped separately. The sample chart uses per-window peaks.
2. Browser experience gives 20 points per passed check per context, averaged across the squad. Check load and recorded paint timing at or below 2,500 ms, layout shift at or below 0.1, longest observed task at or below 200 ms, absence of detected overflow, contrast or label issues, and a verified change after a controlled click. A missing LCP entry can fall back to paint timing. These short lab observations are not field Web Vitals.
3. Clamp each component to 0–100 and round to the nearest integer. Round the mean of the two components for the baseline. A blocker, peak error rate above 5% or peak P95 above 3 seconds prevents a positive live release recommendation. Beta and release cutoffs are 52 and 76 for relaxed, 65 and 85 for standard, 75 and 93 for strict. Strict also requires all high issues to be resolved for release.

These thresholds are engineering heuristics. Review findings in context. A false positive, blocked resource, different fixture or small sample can change the result. Record the selected profile, environment and settings when comparing runs. The sender, brand, preferred aesthetics, simulated votes and optional model advice have no direct scoring weight. Audience choices may change which devices are exercised and therefore which findings are observed. Switching sensitivity changes the decision thresholds only. A simulated fix may estimate improvement but keeps the measured baseline intact. Retest the actual change.

## 如何读懂灰测报告

公网报告会标出资源等待超时或测试规则限制。两者不作为被测网站的缺陷，也不参与打分。点击「查看截图」可核对当时的页面。如果有第二张画面，可以对照首屏与检查后的变化。浏览器加载耗时采用页面自身的导航记录，截图等待时间不另加到加载耗时中。

**先看覆盖范围。** 浏览器明细按模拟设备列出真正记录的访问、点击和耗时。合成人数、浏览器实例数和虚拟负载人数分别统计。10,000 个角色不代表 10,000 名真人到访。演示模式的数据和分数都是示例。

**证据不足时留空。** 只读、公网、仅接口、静态原型、浏览器缺失或检查不完整时不评综合分。实测评分需要一次完整的交互式本机任务，计划中的每个角色均有成功的 2xx 主文档、可检测的内容、加载完成事件、有效的加载与绘制耗时、布局偏移、最长任务和交互记录。至少一次受控点击产生可核验的状态变化，并且本地负载阶段至少一次请求成功且有明确的失败计数。旧记录缺少的状态码不会补写。点击能展开控件，也不能证明登录、支付等业务流程已通过。

**合格任务按两项各占一半计算。**

- 工程健康度从 100 分起算。每条未解决的实测问题按阻断、高、中、细节分别扣 12、6、3、1 分，体验类问题乘 0.4。延迟扣分为超过 650 毫秒的峰值 P95 部分除以 180，错误扣分为峰值错误率乘 95。两项各最多扣 12 分。
- 浏览器体验每个角色有五项等权检查。加载和已记录的绘制时间都不超过 2.5 秒、布局偏移不超过 0.1、最长任务不超过 200 毫秒、未检出溢出及标签或对比度问题、点击后界面状态发生变化。每项通过得 20 分，取小队平均。最大内容绘制缺失时可用已记录的绘制时间作为参考。
- 两项各自限制到 0 至 100 并取整，再将平均数四舍五入。实测有阻断问题、峰值错误率超过 5% 或峰值 P95 超过 3 秒时暂缓发布。宽松、标准、严格三档的灰度与发布门槛分别为 52 / 76、65 / 85、75 / 93。严格档还要求发布时没有未处理的高优先级严重问题。

**区分推演和实测。** 提交者身份、品牌、审美偏好、模拟评论和模型草稿不直接加减实测分。换一批设备可能发现不同的问题，对比时需固定测试环境与人群设置。阈值为公开的工程判断规则，不能替代真人调研。模拟修复不改写原始实测结论，验证修复需再跑一次任务。
