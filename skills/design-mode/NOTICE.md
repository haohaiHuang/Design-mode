# NOTICE — 第三方作品归属与变更声明

本项目包含派生自 **kill-ai-slop** 的内容，原作品以 **Apache License 2.0** 授权。

## 一、原作品

- 名称：kill-ai-slop
- 来源：`https://github.com/yetone/kill-ai-slop`，文件 `skill/references/detection.md`
- 授权：Apache License 2.0（全文见 `https://www.apache.org/licenses/LICENSE-2.0`）
- 说明：本机**没有该仓库的本地副本**，只存在下列派生文件。

## 二、派生文件

| 本地文件 | 派生关系 |
|---|---|
| `tools/lib/kill-slop.mjs` | 将上游 detection 规则翻译成 KS-* 机器检查子集（零依赖转译） |

## 三、变更声明（Apache-2.0 §4(b) 要求）

派生文件对原作品做了以下修改：

1. **只转译子集**：仅转译 KS-03 / KS-04 / KS-05 / KS-08 / KS-14 五条，判定条件为"文本可低误报判定"。
2. **未转译部分**：与本地既存 gate 重复的 tells（01/02、07、15、17、26、29、30、31、33）不再重复实现；需渲染级视觉判定的 tells（06、16、19–22、24、27）与高误报项（09、12、13、18、23、25、28、32、35）放弃机器化，留给人工 Triage。
3. **中文适配**：KS-14 的 AI 文案腔在英文模式基础上补充了中文 AI 词组。
4. **严重度统一**：全部命中标为 `warn`（"疑似"），由模型按流程人工裁决，不直接判 error。
5. **实现语言变更**：上游为 Markdown 规则文本，本地改写为 JavaScript 判定函数（`tools/lib/kill-slop.mjs`），接口为 `AuditFile → Finding[]`。

## 四、若本仓库公开

Apache-2.0 §4(a) 要求随分发附带 License 全文。届时必须：

- 补入 `LICENSE-APACHE-2.0.txt`（完整正文，不得删改）
- 保留本 NOTICE
- 继续保留上述变更声明

当前未公开分发，故未附带正文；**这是待办，不是遗漏**。
