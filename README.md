# 回答风格 · Structured Output

[![npm](https://img.shields.io/npm/v/dsh-structured-output?color=2b7fff&label=npm)](https://www.npmjs.com/package/dsh-structured-output)

[English](./README.en.md) | 简体中文

为 DeepSeek Harness 设置默认回答风格，也可以为单个会话选择不同的表达方式。

打开模型与推理等级的选择菜单，点击「回答风格」进入二级菜单。默认选中「跟随全局」，选择具体风格只影响当前会话；选回「跟随全局」可以取消覆盖。已生成的回答保持原样。

| 风格 | 用途 |
|---|---|
| 智能适配（默认） | 根据问题复杂度组织答案，沿用既有的表达规则 |
| 简洁直接 | 先给结果，保留必要依据与限制 |
| 深度解析 | 解释原理、例子与适用边界 |
| 专业报告 | 按统一维度对比证据与建议 |
| 自然对话 | 以自然段为主，减少标题和列表 |

在「设置 → 通用设置 → 回答偏好」里选择默认回答风格，或点「新建风格」，填写名称和不超过 600 字符的表达偏好。编辑已有风格会同步影响使用它的会话。删除需要确认，引用它的会话改为跟随全局。若删除的是全局默认，则恢复智能适配。同一页还有「过程进度汇报」开关：默认开启，让模型在多步任务中先简短说明进展；仅对 DeepSeek 模型生效，可随时关闭。

全局默认、会话编号与风格的对应关系、自定义风格保存在当前 DSH 配置中。选中的自定义偏好会随请求发送给模型，请勿填写敏感信息。保存冲突时重新读取后再修改。风格在下一次组装模型请求时生效，不会额外调用模型。明确指定的格式和详略优先，模型执行效果可能有差异。

约束范围明确限定为给用户的自然语言，不约束工具调用、工具参数、代理间消息、代码、文件正文或机器可读输出。必要的风险、限制、不确定性与验证结果必须保留，情绪支持和深度解释按需求展开。

1.2.7 的三档示例与实验素材作为离线资料保留在仓库中，不进入运行时提示词。第三轮比较的是两种已经加有表达规则的提示词，不是关闭插件与开启插件的比较，不能证明插件对原生 DSH 无负面影响。当前版本也尚未获得真实 DSH 的多次独立生成与人工盲评证据；本地测试只验证实现及评估工具，不是模型质量保证。

## 安装

支持 DSH `^0.4.0-rc.1`，包含 **0.4.0-rc.2**。仍在用 DSH 0.3.0-rc.5 的用户可安装 `dsh-structured-output@2.1.2`。已有设置无需迁移。

可在 DeepSeek Harness 的插件市场搜索 `dsh-structured-output`，或在插件管理器中安装该包；也可选择本地目录安装本仓库。安装后可在插件管理中停用、重新启用或卸载「回答风格」。

## 可选配置

- `progressUpdates`（布尔，默认 `true`）：在「设置 → 通用设置 → 回答偏好」的「过程进度汇报」开关中切换。插件始终注册 `local:progress-updates` 提示词段落：开启且当前请求为 DeepSeek 模型时，段落要求模型在多步工具任务的批次切换处用一句简短中文向用户汇报进展（写进助手正文而非思考链）；关闭、非 DeepSeek 模型，或用户明确要求静默/只返回 JSON 时，段落文本为空。仅对 DeepSeek 模型注入内容（按当前请求 `provider` / `model` 判断，Kimi、GPT 等其它模型不注入）。

## 兼容

用户明确要求「只返回 JSON」或静默执行、不要过程文字时，本轮不再注入 DeepSeek 进度汇报要求；下一轮恢复正常规则。编辑自定义风格期间若另一窗口修改或删除了该风格，旧草稿不会被覆盖，可改用「用草稿新建」另存。客户端使用模型菜单的 `conversation.input.model.options`、`conversation.input.model.pane` 和设置页的 `settings.general.group`，通过 `configForms` 读写插件条目，不再占用输入框。保存时把当前面板读到的配置修订号传给宿主；如果设置已被另一个窗口或菜单更新，旧面板的保存会被拒绝并提示重新选择，避免整份偏好覆盖新值。宿主通过 `systemPrompt.section` 读取当前风格。`tests/host-check.mjs` 使用安装版提示词服务隔离检查会话覆盖、动态更新、变量原样传递和卸载恢复；`tests/client-check.mjs` 用隔离的浏览器端加载检查设置页和模型菜单的保存保护。这些测试不修改用户设置，也不调用模型。

## 样例与评测

仓库内提供一套离线的样例与评测素材（**不进入运行时提示词**，仅用于校准与回归）：

- `cases/cases.json`：10 条用例（简单 3 / 复杂 3 / 代码 2 / 情绪 2），每条带可机器检查的结构约束。
- `cases/samples/`：4 类正例/反例对照，`tests/score-check.mjs` 断言正例通过、反例不过。
- `examples/pairs.md`：人读版样例对与取舍理由。
- `examples/rubric.md`：相关性/一致性/连贯/流畅四维 rubric（人工或模型裁判用；fluency 为 1–3，不能与 1–5 直接平均）。
- `examples/anti-patterns.md`：套话线索清单（是检查线索，不是词语黑名单）。
- `references/2026-11-12/`：外部参考包（21 个来源、8 组英文 before/after、中文规范与套话原例、评测 rubric 出处、token 预算说明），`scripts/reference-check.mjs` 校验其结构与交叉引用。
- `scripts/lib.mjs`：启发式结构诊断。PASS 要求可机器判定的断言全部通过，分数仅作诊断，不再允许单项违规靠总分抵消；表格需有真实表头与分隔行，围栏支持反引号与波浪号、未闭合时报错，英文句子按句点分段且只数正文（标题、表格行各自有专门断言，不重复计为句子），字数和文件引用同样只统计正文、代码内容不参与正文结构统计。措辞、结论是否先行、疑似重复总结只作人工复核提示，不为必要 caveat 或自然的开头自动扣分。风险／下一步的关键词检查只表示标记存在，语义充分性必须人工或模型复核。
- `scripts/score.mjs <caseId> <answer.md>`：给单条回答打分。
- `scripts/eval.mjs`：批量给 `cases/outputs/<id>.md` 打分并汇总通过率（不调用模型）。用例 id 会拼成文件名，非安全 id（含路径分隔、`..` 或字符不合法）会被拒收并判失败，避免读到输出目录之外的文件。
- `scripts/ab.mjs`：从两个答案目录生成 **甲/乙 随机盲评** 文件与映射（`--seed` 可复现，`--swap` 反序复测）。先验证完整题单与全部非空答案；缺题、空答或重复题号时不写新产物，不生成缩水 map。保留回答自身标题，兼容 `question`／`prompt` 字段。失败时旧输出目录保留，调用方必须检查退出码，不得沿用旧产物。
- `scripts/aggregate.mjs`：合并多个评委结果，输出逐题胜负、分类合计与一致度（两评委给 Cohen κ）；规则固定为「一平一胜取胜、相反取胜计平」。
- `scripts/ab-gate.mjs`：评审门禁，至少两份完整评审；缺题、非法评分、重复题号或评委路径均报错。原偏好模式按一致度、平局比例和胜方判定；`--candidate B --questions questions.json` 开启无退步模式，强制 map 与完整题单一一对应；允许平局，但任一评委判候选输的题都计退步或争议，默认容忍率为零。PASS 仅覆盖输入的固定回答及评审，不等于真实输出质量保证。
- `scripts/token-budget.mjs`：约束常驻提示词 ≤380 token、规则 ≤6 条。
- `scripts/case-lint.mjs`：校验 `cases/cases.json`——重复 id（含仅大小写不同、会写到同一文件的冲突）、缺失字段、未知断言键、断言值类型/范围、id 格式（防止 `analyze()` 静默忽略拼错或写错的约束、防止非法 id 写成越界文件名）。已并入 `npm test`。
- `tests/boot-check.mjs`：校验 `apply()` 注册的段名、顺序与文本。
- `tests/host-check.mjs`：可选的真实宿主服务集成检查；设置 `DSH_APP_ASAR` 为已安装 DSH 的 `app.asar`，并通过 `ELECTRON_RUN_AS_NODE=1` 的 Electron 执行。需本机已安装 DSH，不并入纯 Node 的 `npm test`。检查服务兼容性，不能代替真实模型输出对照。
- `tests/evaluation-check.mjs`：26 项评估器回归场景，覆盖单项断言失败、伪表格、未闭合围栏、英文断句、必要 caveat、标题保留、缺题／空答与完整题单门禁。
- `tests/regression-check.mjs`：10 项指标与路径安全回归——代码块不计入字数、表格行不计入句子、代码里的文件名不满足文件引用断言、非法/越界用例 id 被 `eval` 与 `case-lint` 拒收。
- `tests/safety-check.mjs`：回归评审缺失、无效评分、冲突遮蔽退步、空回答、全平无退步、注册释放及其他段不被改写等情况。使用合成输入，不调用模型。

用法：

```bash
npm test        # boot + 进度/客户端回归 + 评分对拍 + 安全/评估/指标回归 + 用例 lint + token 预算 + 参考包校验
npm run eval    # 把模型输出写入 cases/outputs/<id>.md 后汇总
npm run ab -- --a outputs/a --b outputs/b --questions questions.json --out out --seed 7
npm run aggregate -- --map out/pairwise-map.json --scores judge1.json judge2.json
# CI：一致度低于 80%、平局超过 40%、或要求 B 胜却没赢，都会 FAIL（退出码 1）
npm run ab:gate -- --map out/pairwise-map.json --scores judge1.json judge2.json --require-winner B
# 无退步：A=关闭插件的原生 DSH，B=1.2.9；平局允许，退步/争议默认不允许
npm run ab:gate -- --map out/pairwise-map.json --scores judge1.json judge2.json --candidate B --questions questions.json
```

有效的质量验证还需固定模型版本、采样参数、系统提示及工具权限，逐题独立上下文、多次生成，并保存原始请求响应。按 `examples/rubric.md` 检查正确性、必要信息覆盖、任务完成、用户格式与简洁度；不得只奖励更短或更长。人工复核所有退步/争议项后再讨论启用或发布。

### 外部参考校准（2026-11-12）

- **历史参考**：few-shot 的示例数量建议不是本插件的最优性证据；8 组英文原例仅作离线候选库，1.2.8 不注入示例。
- **确认**：结论先行、不在首段/结尾重复总结，有 GOV.UK 倒金字塔原文依据。
- **确认**：简洁不是普适最优——Microsoft A3 例更长但更易完成任务；情绪支持与深度解释允许详细。
- **调整**：套话清单改为「检查线索，不是黑名单」，只在句首/结尾等明确位置命中，避免误伤必要礼貌、状态词与有序步骤。
- **调整**：评分定位为**结构门槛**，内容质量改由 `examples/rubric.md` 四维复核；token 无跨模型通用最佳值，`token-budget` 的字符启发式结果只是估算，需按目标模型实测。
- **未采纳**：Promptfoo 演示里「一律不道歉」的偏好（必要道歉与共情应保留）。

## 实现

`index.js` 注册 `local:structured-output` 提示词段，优先使用宿主的 `STRUCTURED_OUTPUT` 顺序，缺失时回退到 `9900`。当前会话的选择优先于全局默认。对原生用户消息开头或句尾独立的「只返回 JSON」、开头的「用表格对比」「详细解释」，以及正文中（代码块外）的静默/不要进度汇报等明确要求，按需追加提示。提示按 Agent 和回合隔离，不存消息正文。

按需提示通过宿主正常装配，仍是软约束。命中时会额外占用少量输入 Token，提示词变动也可能影响前缀缓存复用。`tests/boot-check.mjs` 覆盖触发、常规回退、并行 Agent、回合清理和卸载。现有样例仍用于离线评测。

通过 DSH 插件管理器安装或启停，勿手工编辑 profile 清单。

## 许可证

从 2.1.3 起采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)。在 MIT 式授权基础上，明确排除 Anthropic, PBC、其关联方及 Claude 产品/服务使用本作品；非排除主体的正常使用与商业使用不受限制。该协议属于 source-available，不是 OSI 认证的开源协议。此前已按 MIT 发布的版本仍为 MIT。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
