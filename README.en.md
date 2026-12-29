# Response styles · Structured Output

[![npm](https://img.shields.io/npm/v/dsh-structured-output?color=2b7fff&label=npm)](https://www.npmjs.com/package/dsh-structured-output)

[简体中文](./README.md) | English

Set a default response style for DeepSeek Harness, or choose a different style for one session.

Open the model and reasoning effort menu, then click 「回答风格」 to open its submenu. 「跟随全局」 (Follow global) is selected by default. Choosing a style affects only the current session; selecting 「跟随全局」 again removes the override. Answers already generated stay as they are.

| Style | Purpose |
|---|---|
| 智能适配 (Adaptive, default) | Organizes the answer around the question's complexity, using the established expression rules |
| 简洁直接 (Concise) | Leads with the result and keeps necessary evidence and limits |
| 深度解析 (Deep dive) | Explains principles, examples and boundaries of use |
| 专业报告 (Professional report) | Compares evidence and recommendations along consistent dimensions |
| 自然对话 (Natural conversation) | Uses mainly paragraphs, with fewer headings and lists |

Choose the default response style in 「设置 → 通用设置 → 回答偏好」 (Settings → General → Response preferences), or click 「新建风格」 (New style) and enter a name and up to 600 characters of expression preferences. Editing an existing style also affects sessions that use it. Deleting requires confirmation; sessions that reference it switch back to Follow global. Deleting the global default restores Adaptive. The same page has a 「过程进度汇报」 (Progress updates) switch: it is on by default and lets the model briefly state its progress during multi-step work; it applies to DeepSeek models only and can be turned off at any time.

The global default, per-session style assignments and custom styles are stored in the current DSH configuration. Selected custom preferences are sent to the model with the request — do not include sensitive information. If a save conflicts, read again before editing. A style takes effect the next time the model request is assembled and makes no extra model call. Explicit format and detail requirements take precedence; results may vary by model.

The scope is explicitly limited to natural-language text for the user. It does not constrain tool calls, tool arguments, inter-agent messages, code, file contents or machine-readable output. Necessary risks, limitations, uncertainties and verification results must be retained; emotional support and deep explanations expand as needed.

The three-level examples and experimental material from 1.2.7 remain in the repository as offline reference and are not part of the runtime prompt. The third-round comparison tested two prompts that already included expression rules, not the plugin turned off versus on, so it cannot show that the plugin has no negative effect on native DSH. The current version also lacks repeated independent generations on real DSH and blind human evaluation; local tests only check the implementation and evaluation tooling, not answer quality.

## Install

Supports DSH `^0.4.0-rc.1`, including **0.4.0-rc.2**. For DSH 0.3.0-rc.5, install `dsh-structured-output@2.1.2`. Existing settings carry over.

Search for `dsh-structured-output` in the DeepSeek Harness plugin market, install the package from the plugin manager, or install this repository from a local directory. After installation you can disable, re-enable or uninstall 「回答风格」 from plugin management.

## Optional configuration

- `progressUpdates` (boolean, default `true`): toggled by the 「过程进度汇报」 (Progress updates) switch in 「设置 → 通用设置 → 回答偏好」 (Settings → General → Response preferences). The plugin always registers the `local:progress-updates` prompt section. When enabled and the current request uses a DeepSeek model, it asks the model to report progress to the user in one short Chinese sentence at batch transitions in multi-step tool tasks (in the assistant's visible text, not its reasoning); when disabled, for non-DeepSeek models, or when the user explicitly requests silence or JSON-only output, the section text is empty. Content is injected only for DeepSeek models (judged from the current request's `provider` / `model`; Kimi, GPT and other models receive no prompt content).

## Compatibility

When the user explicitly asks for JSON-only output or silent execution without progress text, the DeepSeek progress section is omitted for that turn and restored on the next normal turn. If another window changes or deletes a custom style while it is being edited, the stale draft is preserved and can be saved as a new style. The client uses the model menu slots `conversation.input.model.options` and `conversation.input.model.pane` and the settings slot `settings.general.group`, reading and writing plugin entries through `configForms` instead of occupying the composer. On save it passes the config revision read by the current panel to the host: if the setting was changed by another window or menu, the stale panel's save is rejected and the user is asked to choose again, so old preferences cannot overwrite newer values. The host reads the current style through `systemPrompt.section`. `tests/host-check.mjs` uses the installed prompt service in isolation to check session overrides, live updates, untouched variable placeholders and restore on dispose; `tests/client-check.mjs` uses an isolated browser-side load to check save protection in settings and the model menu. These tests do not change user settings and do not call a model.

## Examples and evaluation

The repository includes offline examples and evaluation material (**not part of the runtime prompt**; for calibration and regression only):

- `cases/cases.json`: 10 cases (3 simple, 3 complex, 2 code, 2 emotional), each with machine-checkable structural constraints.
- `cases/samples/`: positive/negative contrast pairs for 4 categories; `tests/score-check.mjs` asserts that positives pass and negatives fail.
- `examples/pairs.md`: human-readable example pairs and the reasoning behind them.
- `examples/rubric.md`: four-dimension rubric (relevance, consistency, coherence, fluency; fluency is 1–3 and cannot be averaged directly with a 1–5 scale).
- `examples/anti-patterns.md`: a list of cliché signals (checking hints, not a word denylist).
- `references/2026-11-12/`: external reference pack (21 sources, 8 English before/after pairs, original Chinese rule and cliché examples, rubric sources and token-budget notes). `scripts/reference-check.mjs` validates its structure and cross-references.
- `scripts/lib.mjs`: heuristic structural diagnostics. PASS requires every machine-checkable assertion to pass; scores are diagnostic only, and a single violation can no longer be offset by the total score. Tables need real headers and separator rows; code fences accept backticks and tildes and report unclosed fences; English sentences are split at periods and only body text is counted (headings and table rows have their own assertions and are not counted twice); word counts and file references also count only body text and exclude code. Suggested wording problems, conclusion-first checks and suspected repeated summaries are only hints for manual review, not automatic penalties for necessary caveats or natural openings. Risk / next-step keyword checks only show that a marker exists; semantic adequacy requires human or model review.
- `scripts/score.mjs <caseId> <answer.md>`: scores one answer.
- `scripts/eval.mjs`: batch-scores `cases/outputs/<id>.md` and summarizes the pass rate (does not call a model). Case ids become file names; unsafe ids (path separators, `..` or invalid characters) are rejected and counted as failed so files outside the output directory cannot be read.
- `scripts/ab.mjs`: builds randomized blind A/B evaluation files and a mapping from two answer directories (`--seed` for reproducibility, `--swap` to rerun in reverse order). First validates the complete question list and all non-empty answers; missing questions, empty answers or duplicate question numbers produce no new outputs and no shrunken map. Preserves answer headings and supports `question` / `prompt` fields. On failure the old output directory is kept; the caller must check the exit code and must not reuse old output.
- `scripts/aggregate.mjs`: merges multiple judges' results, with per-question winners, category totals and agreement (Cohen κ for two judges). Fixed rule: one tie and one win is a win; opposite winners count as a tie.
- `scripts/ab-gate.mjs`: review gate requiring at least two complete review files; missing questions, invalid scores, duplicate question numbers or a missing judge path all error. In the original preference mode it uses agreement, tie rate and the winner. `--candidate B --questions questions.json` enables no-regression mode and requires the map to match the question list one-to-one; ties are allowed, but any question where one judge scores the candidate worse counts as a regression or dispute, with zero tolerance by default. PASS covers only the supplied answers and reviews and is not a quality guarantee for new output.
- `scripts/token-budget.mjs`: constrains the persistent prompt to ≤380 tokens and rules to ≤6.
- `scripts/case-lint.mjs`: validates `cases/cases.json` — duplicate ids (including case-only conflicts that would write the same file), missing fields, unknown assertion keys, assertion value types/ranges, and id format (so typos are not silently ignored and invalid ids cannot become out-of-range file names). Included in `npm test`.
- `tests/boot-check.mjs`: validates the sections registered by `apply()`, their order and text.
- `tests/host-check.mjs`: optional integration check against the real host service. Set `DSH_APP_ASAR` to the installed DSH `app.asar` and run it with Electron in `ELECTRON_RUN_AS_NODE=1` mode. Requires a local DSH install and is not part of pure-Node `npm test`. Checks service compatibility, not real model output quality.
- `tests/evaluation-check.mjs`: 26 evaluator regression scenarios covering single assertion failure, fake tables, unclosed fences, English sentence splitting, required caveats, heading retention, missing/blank answers and complete question-list gates.
- `tests/regression-check.mjs`: 10 metric and path-safety regressions — code blocks do not count towards word counts, table rows do not count as sentences, file names in code do not satisfy file-reference assertions, and invalid/out-of-range case ids are rejected by `eval` and `case-lint`.
- `tests/safety-check.mjs`: regression checks for missing reviews, invalid scores, conflicting grading hiding a regression, blank answers, all ties without regression, and prompt disposal without rewriting other sections. Uses synthetic input and does not call a model.

Usage:

```bash
npm test        # boot + progress/client regressions + scoring comparison + safety/evaluation/regression checks + case lint + token budget + reference pack check
npm run eval    # write model outputs to cases/outputs/<id>.md, then summarize
npm run ab -- --a outputs/a --b outputs/b --questions questions.json --out out --seed 7
npm run aggregate -- --map out/pairwise-map.json --scores judge1.json judge2.json
# CI: agreement below 80%, ties above 40%, or requiring B to win without a win all FAIL (exit code 1)
npm run ab:gate -- --map out/pairwise-map.json --scores judge1.json judge2.json --require-winner B
# No regression: A=DSH with the plugin off, B=1.2.9; ties allowed, regressions/disputes not allowed by default
npm run ab:gate -- --map out/pairwise-map.json --scores judge1.json judge2.json --candidate B --questions questions.json
```

Valid quality evidence also requires fixed model versions, sampling parameters, system prompts and tool permissions; independent contexts and multiple generations per question; and saved raw requests and responses. Use `examples/rubric.md` to check correctness, coverage of necessary information, task completion, the user's requested format and concision; do not reward only shorter or longer answers. Manually review all regressions/disputes before discussing enabling or publishing changes.

### External reference calibration (2026-11-12)

- **Historical reference**: a recommendation for the number of few-shot examples is not evidence that it is optimal for this plugin; the 8 English examples are only an offline candidate library and are not injected in 1.2.8.
- **Confirmed**: conclusion-first, and no repeated summary in the opening or closing paragraph, has a basis in GOV.UK's inverted pyramid guidance.
- **Confirmed**: concision is not universally best — Microsoft's A3 example is longer but helps task completion more easily; emotional support and deep explanations may be detailed.
- **Adjusted**: the cliché checklist is checking hints, not a denylist, and only matches at explicit positions such as the start or end of sentences, to avoid penalizing necessary politeness, status words or ordered steps.
- **Adjusted**: scoring is positioned as a structural gate; content quality is reviewed separately with the four dimensions in `examples/rubric.md`. There is no universal best token count across models; `token-budget` is only a character heuristic estimate and needs measurement on the target model.
- **Not adopted**: Promptfoo's preference of never apologizing. Necessary apologies and empathy should remain.

## Implementation

`index.js` registers the `local:structured-output` prompt section, preferring the host's `STRUCTURED_OUTPUT` order and falling back to `9900`. The current session's choice takes precedence over the global default. Explicit requests such as “return only JSON” at the start or as a standalone trailing instruction, leading requests such as “compare in a table” or “explain in detail”, and quiet/no-progress instructions in prose outside code fences add an on-demand prompt. Prompts are isolated per Agent and per turn and do not store message text.

On-demand prompts are assembled through the host as usual and remain soft guidance. When matched they use a few extra input tokens, and prompt changes can reduce prefix-cache reuse. `tests/boot-check.mjs` covers triggering, normal fallback, parallel Agents, turn cleanup and disposal. Existing examples remain for offline evaluation.

Install or toggle via the DSH plugin manager; do not edit the profile list by hand.

## License

Starting with 2.1.3, this package is licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE). In addition to the MIT-style terms, it excludes Anthropic, PBC, its affiliates and Claude products/services from using the Work; commercial use by non-excluded parties is allowed. It is source-available and not an OSI-approved open-source license. Versions already released under MIT remain MIT.

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
