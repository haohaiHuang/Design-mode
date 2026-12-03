# resources/

## `design-references.md` — 设计资源台账

**归属：本仓库。** 这份台账由 design-mode 维护，`tools/core.mjs` 的 `LEDGER` 常量读它，`workflow.md` 环节 1 把它当「用户精选资产」的主源（铁律 7：用户精选资产 > 外部参考）。

**运行位置**：`~/resources/design-references.md`，**不是**仓库内的路径。

为什么这样放：
- 它是**个人数据**（你自己攒的参考站清单），不是代码，不该跟着仓库 clone 到别人机器上
- 但它的**格式与维护规则归 design-mode**——增删改走 `skills/design-mode/references/registry.md` 的维护协议

**这份仓库副本的作用**：只作格式样板与内容备份。工具运行时读的是 `~/resources/` 那一份。

```bash
# 从仓库副本恢复（换机时）
cp resources/design-references.md ~/resources/

# 反向备份（本机台账更新后）
cp ~/resources/design-references.md resources/
```

## `my-pi-skills` 侧说明

`my-pi-skills/skills/skill-router/scripts/catalog.sh` 会在扫描时列出 `~/resources/design-references.md` 的存在性。那是**只读探测**，不做内容消费，也不负责维护——维护方是本仓库。
