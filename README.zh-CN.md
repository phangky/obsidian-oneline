# OneLine

**一张分布式表格。** 每一行都以纯文本写在普通笔记里；一个 `oneline`
查询块会把 vault 中匹配的行汇总成一张可筛选的 Markdown 表格。用 `;trip`
这样的触发词可以快速新增记录。不同的查询块可以把同一批笔记变成不同的表格。

**一行一条记录。**

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md)

[![GitHub release](https://img.shields.io/github/v/release/phangky/obsidian-oneline?style=flat-square)](https://github.com/phangky/obsidian-oneline/releases)
[![License](https://img.shields.io/github/license/phangky/obsidian-oneline?style=flat-square)](LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.8.7%2B-7C3AED?style=flat-square)](https://obsidian.md)

![OneLine 分布式表格](assets/screenshots/distributed-diagram.zh-CN.png)

## 分布式表格怎么工作

OneLine 不会把行搬到一个中心笔记或数据库里。每一行都留在你写下它的笔记中。

例如，下面三篇笔记同时包含 `trip` 和 `food` 记录：

**`Trips/香港之旅.md`**

```markdown
#trip | 🌍香港 | 📅2025-11-18 | 💰1200 | ⭐⭐⭐⭐
#food | 🥟点心 | 📍香港 | 💰60 | ⭐⭐⭐⭐
```

**`Trips/拉斯维加斯之旅.md`**

```markdown
#trip | 🌍拉斯维加斯 | 📅2026-01-20 | 💰4800 | ⭐⭐⭐
#food | 🍤鲜虾鸡尾杯 | 📍拉斯维加斯 | 💰150 | ⭐⭐⭐
```

**`Daily/2026-12-01.md`**

```markdown
#trip | 🌍古晋 | 📅2026-12-01 | 💰80 | ⭐⭐⭐⭐⭐
#trip | 🌍西连 | 📅2026-12-01 | 💰35 | ⭐⭐⭐⭐
#food | 🍜哥罗面 | 📍古晋 | 💰8 | ⭐⭐⭐⭐⭐
#food | 🍲竹筒鸡 | 📍西连 | 💰12 | ⭐⭐⭐⭐
```

`#food` 行使用第二个档案：

```text
#food | 🍜菜名 | 📍地点 | 💰价格(RM):right | ⭐评分
```

一篇笔记可以有一条或多条记录，也可以混用不同 tag。查询只会选出匹配的行。在汇总笔记里放一个 `#trip` 查询：

**`旅行仪表盘.md`**

````markdown
```oneline
#trip
```
````

OneLine 会汇总所有笔记中的 `#trip` 匹配行，生成一张表格。这个查询不会显示 `#food` 行。来源列默认显示每行来自哪里；点击即可跳回原始行。修改来源笔记，表格会更新。

![Trip 表格](assets/screenshots/distributed-table.zh-CN.png)

不用维护 frontmatter，不用给每篇笔记填字段，也不用数据库。记录行本身就是可读的纯文本；需要时，同一批行就变成表格。

| 方式 | 记录 | 浏览 |
|---|---|---|
| frontmatter / 属性 | 每篇填字段 | 需要额外工具 |
| 只用 tag | 快 | 只有搜索结果，没有表格 |
| OneLine | 一行纯文本 | 查询块生成表格 |

### 同一批笔记，多个仪表盘

同一批来源笔记可以供给多个仪表盘。旅行仪表盘继续使用 `#trip`；再创建一个美食仪表盘，放入：

**`美食仪表盘.md`**

````markdown
```oneline
#food
```
````

![多个仪表盘](assets/screenshots/distributed-dashboards.zh-CN.png)

美食仪表盘会显示同一批笔记里的 `#food` 行：

![美食表格](assets/screenshots/distributed-food-table.zh-CN.png)

数据只写在来源笔记里一次。每个仪表盘只是一个查询：`#trip` 行会出现在旅行仪表盘，`#food` 行会出现在美食仪表盘。修改笔记中的一行，所有查询它的仪表盘都会更新。

## 功能

- 纯文本记录，不需要 frontmatter、属性或数据库。
- 把整个 vault 当成一张分布式表格：行留在各自笔记里，查询块负责汇总呈现。
- 适用于任何类型的记录：旅行、阅读、运动等等。
- 汇总 vault 里任意 Markdown 文件的记录行。
- 用「图标 + 列名」自定义表头，列名和列数量都由你决定。
- 用 `;trip` 这样的编辑器触发词快速插入记录。
- 用类似 Obsidian 搜索的简单语法筛选。
- 用 `hide-column` 按查询隐藏指定列。
- 用 `group-by` 分组，并为同组后续行显示可配置的占位符。
- 用 `:sum` 汇总数值列，并在最后一页显示总数行。
- 在当前表格内搜索，不改变 query 结果。
- 长查询可以拆成多行，继续使用现有的 AND/OR 规则。
- 输入 `@` 可列出并筛选当前 tag 的列名。
- 用 `:left`、`:center`、`:right` 设置列对齐。
- 来源列可隐藏、放在第一/最后一列，也可显示标题或链接图标。
- 显示每条记录的来源，点击可跳转到原始行。
- 单元格按 Markdown 渲染，`[[链接]]` 可点。
- 大表格分页。
- 界面跟随 Obsidian 语言设置（英文、简体中文、繁体中文）。
- 纯本地运行，不联网、不遥测。

## 安装

### 社区插件

1. 打开 **设置 → 第三方插件**。
2. 选择 **浏览**，搜索 **OneLine**，安装并启用。

也可以在 [社区插件目录](https://community.obsidian.md/plugins/oneline) 查看。

### BRAT（测试版）

1. 安装并启用 [BRAT](https://github.com/TfTHacker/obsidian42-brat)。
2. 运行 **BRAT: Add a beta plugin for testing**。
3. 输入 `phangky/obsidian-oneline`。
4. 在 **设置 → 第三方插件** 中启用 **OneLine**。

### 手动安装

1. 从最新 release 下载 `main.js`、`manifest.json`、`styles.css`。
2. 放进 `<Vault>/.obsidian/plugins/oneline/`。
3. 重启 Obsidian。
4. 在 **设置 → 第三方插件** 中启用 **OneLine**。

## 快速开始

### 1. 创建 Tag Profile

打开 **设置 → OneLine → Tag profiles**，添加一个档案：

- **Tag**：`trip`
- **表头**：`🌍目的地 | 📅日期 | 💰费用(RM):right | ⭐评分`
- **Trigger**：`trip`
- **插入模板**：`🌍${cursor} | 📅 | 💰 | ⭐`

表头和插入模板会自动加上 `#标签 |`，只填标签后面的字段。

表头里每段第一个 emoji 是列图标，剩下的文字是列名，也是查询用的 key
（例如 `目的地:香港`）。

要尝试下面的 `#food` 行，再添加一个档案：

- **Tag**：`food`
- **表头**：`🍜菜名 | 📍地点 | 💰价格(RM):right | ⭐评分`
- **Trigger**：`food`
- **插入模板**：`🍜${cursor} | 📍 | 💰 | ⭐`

### 2. 在不同笔记里添加记录

在任意笔记里输入 `;trip`，然后按空格或 Enter：

```
;trip
```

OneLine 会把 token 替换成插入模板，并把光标放到 `${cursor}` 的位置：

```
#trip | 🌍 | 📅 | 💰 | ⭐
```

也可以直接写记录行。同一个 tag 可以出现在任何笔记里，一篇笔记可以有多行，也可以混用不同 tag。下面的笔记还包含第二个 food 档案里的 `#food` 行：

**`Trips/香港之旅.md`**

```markdown
#trip | 🌍香港 | 📅2025-11-18 | 💰1200 | ⭐⭐⭐⭐
#food | 🥟点心 | 📍香港 | 💰60 | ⭐⭐⭐⭐
```

**`Trips/拉斯维加斯之旅.md`**

```markdown
#trip | 🌍拉斯维加斯 | 📅2026-01-20 | 💰4800 | ⭐⭐⭐
#food | 🍤鲜虾鸡尾杯 | 📍拉斯维加斯 | 💰150 | ⭐⭐⭐
```

**`Daily/2026-12-01.md`**

```markdown
#trip | 🌍古晋 | 📅2026-12-01 | 💰80 | ⭐⭐⭐⭐⭐
#trip | 🌍西连 | 📅2026-12-01 | 💰35 | ⭐⭐⭐⭐
#food | 🍜哥罗面 | 📍古晋 | 💰8 | ⭐⭐⭐⭐⭐
#food | 🍲竹筒鸡 | 📍西连 | 💰12 | ⭐⭐⭐⭐
```

上面的反引号只是展示格式。请把记录行直接写进笔记；代码块内的记录行会被跳过。

### 3. 把记录显示成表格

在汇总笔记里另外加一个 `oneline` 代码块；记录行要放在这个代码块外面：

**`旅行仪表盘.md`**

````
```oneline
#trip
```
````

来源列默认显示笔记标题（`香港之旅`、`拉斯维加斯之旅`、`2026-12-01`），这样能直接看到同一张表来自多篇笔记。`#trip` 查询会忽略 `#food` 行；查询 `#food` 时它们才会出现在美食仪表盘。

## 数据行格式

```
#tag | 字段 1 | 字段 2 | ...
```

- 去掉可选的列表/引用前缀（`- `、`> `、`1. ` 等）后，行首必须是已配置的 tag。
- 字段分隔符是 `|` 或全角 `｜`。
- `[[链接|别名]]`、转义 `\|`、行内代码、双引号里的分隔符不会被拆开。
- tag 不区分大小写，精确匹配，不展开子标签。
- 围栏代码块、行内代码、YAML frontmatter、`%% 注释 %%`、`<!-- HTML 注释 -->`
  里的行会被跳过。
- 字段少于表头时补空，多于表头时忽略多余部分，并在表格里给出警告。
- 全部按纯文本处理，不解析货币、评分或多值。

## 表头与列

每个 Tag Profile 必须填写完整档案。本文教程使用 `#trip` 和第二个 `#food` 档案；其他档案可以使用任意 tag 和列。例如：

```
#trip | 🌍目的地 | 📅日期 | 💰费用(RM):right | ⭐评分
#food | 🍜菜名 | 📍地点 | 💰价格(RM):right | ⭐评分
#reading | 📚书名 | ✍️作者 | ⭐评分 | 📝笔记
#haircut | ✂️发型 | 📍理发师 | 💰价格(RM):right | 📅日期
#workout | 🏋️运动 | 🔁组数 | ⏱时长 | 📅日期
```

档案必须同时有：**标签**、**表头**、**触发词**、**插入模板**。缺少任何一项都会报错，且该档案不会用于表格或触发词。触发词最多 **20 个字符**。

列完全自定义：列名和列数量都可以自己决定，没有固定上限；列很多时表格会横向滚动。

在档案编辑弹窗里只填标签后面的字段；保存时会自动加上 `#标签 |`。

规则：

- 第一段是 tag。
- 后面的每一段是一列。
- 第一个 emoji 是图标，其余是列名。
- 列名不能含空格、`:` / `：`、`|` / `｜`，同一 tag 内不能重复。
- 单位写在表头时不要加空格：用 `费用(RM)`，不要写 `费用 (RM)`。
- 保留字：`per-page`、`sort`、`limit`、`hide-column`、`group-by`、`source`。
- 非法表头会在设置页报错并跳过。

支持的表头指令：

| 指令 | 作用 | 示例 |
| --- | --- | --- |
| `:left` | 左对齐该列 | `菜名:left` |
| `:center` | 居中对齐该列 | `地点:center` |
| `:right` | 右对齐该列 | `价格:right` |
| `:sum` | 汇总该列的严格数值并显示总数行 | `价格(RM):right:sum` |

指令会从显示名称和查询 key 中移除。`:sum` 可与对齐以任意顺序组合；推荐写成 `:right:sum`。详细规则见下文「汇总列」。

### 汇总列

在一个或多个数值列末尾加 `:sum`，会在表格末尾追加总数行：

```
#trip | 🌍目的地 | 📅日期 | 💰费用(RM):right:sum | ⭐评分
```

多个 sum 列共用同一行总数；标签跟随界面语言（`Total`、`总数`、`總數`）。
可在 **设置 → OneLine → 表格显示 → 总分行样式** 选择普通或加粗。

- 只汇总严格的整数和小数。解析前会移除该列配置的图标，但 `RM1200`、`$1200`、`B1200`、`1,200` 不会被识别为数字。
- 空单元格会跳过；其它非数字单元格不计入合计，并给出 warning。
- 汇总基于当前 query 和表格搜索过滤后的结果，不是当前页。
- 总数行只在最后一页显示；不分页时直接显示在表格底部。
- 被 `hide-column` 隐藏的 sum 列不参与合计；如果所有 sum 列都被隐藏，就不显示总数行。
- 与 `group-by` 同时使用时，总数是整体合计，不是每个 group 的小计。
- 用于 `group-by` 的列不能同时使用 `:sum`。分组优先：该列的 `:sum` 会被忽略并给出 warning，其它 `:sum` 列仍然正常合计。
- Total 标签放在第一个非 sum 数据列；如果所有数据列都是 sum 列，可能以 `Total: 数值` 的形式显示在 sum 单元格中。
- 总数行是普通 Markdown 表格行，不使用 HTML `colspan` / `rowspan`，也不使用额外 CSS。

## 触发词

触发词会在输入时插入记录模板。它和表头放在同一个 Tag Profile 里。

- **前缀**：全局一个符号，默认 `;`。可以在设置里改成 `:`。不允许字母、数字、空白和 Markdown 保留字符。
- **Trigger**：前缀后面的关键词。`trip` 对应 `;trip`。
- **插入模板**：标签后面的字段。用 `${cursor}` 指定光标位置；不写就放在末尾。标签会自动加上。

行为：

- 输入 `;trip` 后再输入分隔符（空格、Enter、`|` 等），token 会被替换，分隔符保留。
- 输入前缀和部分 trigger（例如 `;t`）会显示带预览的候选；按 Enter 或 Tab 立即插入。
- 前缀必须在行首或空白之后。`abc;trip` 不会展开。
- trigger 不区分大小写。
- 触发词只在编辑器里工作，阅读视图不触发。
- 代码块、行内代码、YAML frontmatter、`%% 注释 %%`、`<!-- HTML 注释 -->` 里不触发。
- 关闭 **Auto-expand** 后，只能用 **Expand trigger** 命令。
- `Ctrl+Z` 一步撤销插入。

在档案编辑弹窗里点 **Generate from header**，会自动生成一个对齐的插入模板，并在第一列放 `${cursor}`。

## 查询语法

在 `oneline` 代码块里写查询：

````
```oneline
#tag [条件...] [hide-column:列1,列2] [group-by:列] [per-page:N]
```
````

所有非空行会用空格连接成一条查询；空行忽略。第一个 token 必须是 tag；出现第二个 `#tag` 会报错。

下面的示例使用快速开始里的 `trip` 档案；同样的语法也适用于 `food` 档案。

### 查询指令

| 指令 | 用途 | 示例 |
|---|---|---|
| `per-page:N` | 每页条数 | `per-page:20` |
| `hide-column:列1,列2` | 隐藏数据列 | `hide-column:费用(RM),评分` |
| `group-by:列` / `group-by:source` | 按一个列或来源笔记分组 | `group-by:日期`、`group-by:source` |

### 条件

| 写法 | 含义 |
|---|---|
| `#trip` | 该 tag 的全部记录 |
| `香港` | 任意数据列包含 `香港` |
| `目的地:香港` | `目的地` 列包含 `香港` |
| `日期:2025-11-18` | `日期` 列包含 `2025-11-18` |
| `目的地:香港 日期:2025-11-18` | 不同列：AND |
| `目的地:香港 目的地:拉斯维加斯` | 同一列：OR |
| `目的地:香港 -目的地:拉斯维加斯` | `-` 表示排除 |
| `目的地:"香港 市区"` | 值含空格时用引号 |
| `目的地:[[香港 市区]]` | `[[wikilink]]` 里的空格保留 |

匹配方式是不区分大小写的**子串**匹配。裸词会搜所有数据列，但不搜 tag 和表头。

### 隐藏列

用 `hide-column` 在这张表里隐藏一个或多个数据列。隐藏的列仍然参与筛选。

````
```oneline
#trip hide-column:费用(RM),评分
```
````

也可以重复写：

````
```oneline
#trip hide-column:费用(RM) hide-column:评分
```
````

- 列名不区分大小写。
- 多个列用逗号或全角逗号分隔。
- 列名本身含逗号时，用引号作为单个列名：`hide-column:"Price,People"`。
- 未知列、空值或 `-hide-column` 会产生警告并被忽略。
- 来源列由 **设置 → OneLine → 来源 → 位置** 控制，不受 `hide-column` 影响。
- 在 `hide-column:` 或逗号后面输入 `@` 可以打开列名建议；选中后只插入列名，不插入冒号。

### 分组

用 `group-by` 按一个数据列或内置来源笔记分组：

````
```oneline
#trip group-by:日期
#trip group-by:source
```
````

每组第一行显示 group 值；同组后续行显示重复占位符（默认 `.`）。仍然是普通 Markdown 表格单元格。

- group 按值第一次出现的顺序排列；组内保持原顺序。分组会重排行，把相同 group 值放在一起，但不是排序。
- 只允许一个 `group-by` 列；重复会出现 warning。
- `group-by` 列不能被隐藏；冲突的 `hide-column` 会被忽略并给出 warning。
- `group-by` 列不能同时使用 `:sum`。分组优先：该列的 `:sum` 会被忽略并给出 warning，其它 `:sum` 列仍然正常合计。
- 空 group 值默认显示 `（无组别）`；可在 **设置 → OneLine → 分组** 修改括号内文字。
- 同组重复文字也在同一设置组里修改。
- 分页从 group 中间开始时，新页第一行会重新显示 group 值。
- `group-by:source` 表示按来源笔记分组，关键字始终是英文 `source`，不随界面语言翻译。分组按键使用完整来源路径；首行显示笔记标题；Source 列被隐藏时会自动显示。即使 Source 标签设为链接图标，source 分组首行也会显示笔记标题。不同文件夹下的同名笔记仍会按完整路径分成不同组。
- `source` 是保留列名（不区分大小写）；如果已有档案使用名为 Source 的数据列，需要重命名该列。
- 在 `group-by:` 后输入 `@` 可以选择列名；候选里还会提供本地化的“来源”选项，选中后插入 `source`。

启用分组时，结果计数旁会显示 `group-by:列名` 或 `group-by:source`。

分组只改变表格的显示方式：把相同 group 值的行排在一起，同组后续行显示占位文字。它不会使用 HTML `colspan` / `rowspan`，不会注入 CSS，也不会执行额外脚本；原始记录不会被修改，表格仍然是普通 Markdown 表格。行顺序会变化，让相同 group 值相邻。

![按日期分组](assets/screenshots/group-by-date.zh-CN.png)

### 列名建议

在查询第一行或后续任意条件行输入 `@`，会列出该 tag 的所有列名；继续输入
`@目的地` 可过滤。按 Enter 或 Tab 选中后插入 `目的地:`。输入 `-@` 会插入
`-目的地:` 这样的排除条件。`@` 只在 `oneline` 代码块内生效，不属于查询语法。

### 例子

````
```oneline
#trip
```
````

````
```oneline
#trip
目的地:香港
日期:2025-11-18
per-page:20
```
````

````
```oneline
#trip 目的地:香港
```
````

````
```oneline
#trip 目的地:香港 -目的地:拉斯维加斯
```
````

## 设置

设置分为 **Tag profiles**、**表格显示**、**分组（group-by）**、**来源**、**触发词**、**扫描** 六组。

| 设置 | 默认 | 说明 |
|---|---|---|
| Tag profiles | 空 | 管理 tag、表头、触发词、插入模板 |
| 表格标题 | 胶囊 | 选择关闭、胶囊、行内或两行 |
| 表头样式 | 跟随主题 | 跟随主题、分格、极简或无背景 |
| 来源：位置 | 第一列 | 不显示、第一列或最后一列 |
| 来源：表头 | 自动（`🔗 来源`） | 自定义表头文字；留空则跟随界面语言 |
| 来源：内容 | 笔记标题 | 笔记标题或链接图标 |
| 来源：标题显示 | 截断 | 长标题截断、换行或显示完整标题 |
| 隐藏单元格内的列图标 | 关 | 去掉单元格里重复的列图标；表头图标保留 |
| 分组：空分组文字 | 自动（`无组别`） | `group-by` 遇到空 group 值时括号内显示的文字；留空则跟随界面语言 |
| 分组：同组重复文字 | `.` | `group-by` 同一组后续行显示的文字 |
| 总分行样式 | 加粗 | `:sum` 总数行使用普通或加粗文字 |
| 每页条数 | 20 | 选择 10、20、30、50、100 或 200；可被 `per-page:N` 覆盖 |
| 前缀 | `;` | 全局触发符号，可改为 `:` |
| 自动展开 | 开 | 输入分隔符时自动替换 |
| 扫描范围 | 整个 vault | 整个 vault、只扫描选定文件夹、或排除选定文件夹 |
| 重建索引 | — | 手动重新扫描 |

修改 tag 或表头会重建索引；只改触发词/插入模板不会重扫 vault。

文件夹通过可搜索弹窗选择；包含子文件夹。选择 **只扫描这些文件夹** 但列表为空时，不会扫描任何文件，直到添加一个文件夹。

## 索引如何工作

- Obsidian 加载完成后，插件在本地建立索引。
- 先用 Obsidian 的 metadata cache 预筛文件，再读取命中的笔记。
- 文件变动会 debounce 后再更新索引。
- 已打开的表格会自动重新渲染。
- 记录顺序：文件路径字母序，再按行号升序。

## 隐私

OneLine 完全在本地运行。

- 不联网。
- 不收集遥测。
- 不会读取 vault 之外的文件，也不会把内容发送到任何地方。

## 兼容性

- Obsidian 1.8.7 或更高。
- 桌面端与移动端（`isDesktopOnly: false`）。

## 语言

界面跟随 Obsidian 的语言设置。支持英文、简体中文和繁体中文；其他语言回退英文。

## 限制

- 不支持排序、`sort:`、`limit:`、点表头排序。
- 不解析货币、评分、多值、日期。
- 不导出 CSV，不能在表格里编辑。
- 一个代码块只渲染一张表。
- 一个 tag 只能有一个触发词（不支持别名）。
- 原始数据行在笔记里保持可见。

## 故障排查

**表格是空的。**

- tag 在 **Tag profiles** 里配置了吗？
- 记录行（去掉列表/引用前缀后）是以 `#tag` 开头吗？
- 行里有 `|` 或 `｜` 吗？
- 行是不是在代码块、frontmatter 或注释里？这些会被跳过。

**列错位了。**

- 检查字段数量。少补空、多忽略；表格会显示文件和行号警告。

**搜索结果不符合预期。**

- 是不区分大小写的子串匹配。`目的地:香港` 也会命中 `香港 市区`。多加条件缩小范围。

**触发词没有展开。**

- 前缀是在行首或空格之后吗？
- 是不是在代码块、行内代码、frontmatter 或注释里？
- trigger 后面输入分隔符（空格、Enter、`|`）了吗？
- **Auto-expand** 关了吗？关了就用 **Expand trigger** 命令。
- Tag Profile 里同时填了 trigger 和插入模板吗？

**改了设置但表格没更新。**

- 等 debounce 结束，或重新打开笔记；也可以点 **重建索引**。

## 项目状态

这是我个人在用的项目，开源出来看看是否对别人也有用。欢迎提 issue；PR 会尽力 review，但不承诺时间，也没有固定功能路线图。

这个项目在开发过程中使用了 AI 辅助；发布行为有自动化测试和手动验证覆盖。

## 贡献

欢迎提 issue 和 PR。PR 会尽力 review，但不承诺时间，也没有固定功能路线图。开始前请先读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 开发

要求 Node.js 22.12 或更高。

```bash
npm install
npm run dev      # 监听构建
npm run build    # 生产构建
npm run lint
npm test
```

本地测试：

1. 把 `main.js`、`manifest.json`、`styles.css` 复制到
   `<Vault>/.obsidian/plugins/oneline/`。
2. 重启 Obsidian 并启用 **OneLine**。

详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 发布流程

1. 更新 `manifest.json` 与 `package.json` 的版本。
2. 在 `versions.json` 里加入新版本和最低 Obsidian 版本。
3. 提交后打与版本完全一致的 tag（不要 `v` 前缀）：

   ```bash
   git tag 0.4.0
   git push origin 0.4.0
   ```

4. release workflow 会自动构建，并创建一个 draft release，附
   `main.js`、`manifest.json`、`styles.css`。
5. 到 GitHub 发布该 draft。

## 许可证

[MIT](LICENSE)

## 致谢

项目最初基于官方的
[Obsidian sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin)。
