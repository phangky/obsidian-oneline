# OneLine

**一張分散式表格。** 每一行都以純文字寫在一般筆記裡；一個 `oneline`
查詢區塊會把 vault 中符合的紀錄彙整成一張可篩選的 Markdown 表格。用
`;trip` 這樣的觸發詞可以快速新增紀錄。不同的查詢區塊可以把同一批筆記變成不同的表格。

**一行一筆紀錄。**

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md)

[![GitHub release](https://img.shields.io/github/v/release/phangky/obsidian-oneline?style=flat-square)](https://github.com/phangky/obsidian-oneline/releases)
[![License](https://img.shields.io/github/license/phangky/obsidian-oneline?style=flat-square)](LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.8.7%2B-7C3AED?style=flat-square)](https://obsidian.md)

![OneLine 分散式表格](assets/screenshots/distributed-diagram.zh-TW.png)

## 分散式表格怎麼運作

OneLine 不會把列搬到一個中心筆記或資料庫裡。每一列都留在你寫下它的筆記中。

例如，下面三篇筆記同時包含 `trip` 和 `food` 紀錄：

**`Trips/香港之旅.md`**

```markdown
#trip | 🌍香港 | 📅2025-11-18 | 💰1200 | ⭐⭐⭐⭐
#food | 🥟點心 | 📍香港 | 💰60 | ⭐⭐⭐⭐
```

**`Trips/拉斯維加斯之旅.md`**

```markdown
#trip | 🌍拉斯維加斯 | 📅2026-01-20 | 💰4800 | ⭐⭐⭐
#food | 🍤鮮蝦雞尾杯 | 📍拉斯維加斯 | 💰150 | ⭐⭐⭐
```

**`Daily/2026-12-01.md`**

```markdown
#trip | 🌍古晉 | 📅2026-12-01 | 💰80 | ⭐⭐⭐⭐⭐
#trip | 🌍西連 | 📅2026-12-01 | 💰35 | ⭐⭐⭐⭐
#food | 🍜哥羅麵 | 📍古晉 | 💰8 | ⭐⭐⭐⭐⭐
#food | 🍲竹筒雞 | 📍西連 | 💰12 | ⭐⭐⭐⭐
```

`#food` 列使用第二個設定檔：

```text
#food | 🍜菜名 | 📍地點 | 💰價格(RM):right | ⭐評分
```

一篇筆記可以有一筆或多筆紀錄，也可以混用不同 tag。查詢只會選出符合的列。在彙整筆記裡放一個 `#trip` 查詢：

**`旅行儀表板.md`**

````markdown
```oneline
#trip
```
````

OneLine 會彙整所有筆記中的 `#trip` 符合列，產生一張表格。這個查詢不會顯示 `#food` 列。來源欄預設顯示每一列來自哪裡；點擊即可跳回原始行。修改來源筆記，表格就會更新。

![Trip 表格](assets/screenshots/distributed-table.zh-TW.png)

不用維護 frontmatter，不用為每篇筆記填欄位，也不用資料庫。紀錄行本身就是可讀的純文字；需要時，同一批紀錄就變成表格。

| 方式 | 記錄 | 瀏覽 |
|---|---|---|
| frontmatter / 屬性 | 每篇填欄位 | 需要額外工具 |
| 只用 tag | 快 | 只有搜尋結果，沒有表格 |
| OneLine | 一行純文字 | 查詢區塊產生表格 |

### 同一批筆記，多個儀表板

同一批來源筆記可以供給多個儀表板。旅行儀表板繼續使用 `#trip`；再建立一個美食儀表板，放入：

**`美食儀表板.md`**

````markdown
```oneline
#food
```
````

![多個儀表板](assets/screenshots/distributed-dashboards.zh-TW.png)

美食儀表板會顯示同一批筆記裡的 `#food` 列：

![美食表格](assets/screenshots/distributed-food-table.zh-TW.png)

資料只寫在來源筆記裡一次。每個儀表板只是一個查詢：`#trip` 列會出現在旅行儀表板，`#food` 列會出現在美食儀表板。修改筆記中的一列，所有查詢它的儀表板都會更新。

## 功能

- 純文字紀錄，不需要 frontmatter、屬性，或資料庫。
- 把整個 vault 當成一張分散式表格：列留在各自筆記裡，查詢區塊負責彙整呈現。
- 適用於任何類型的紀錄：旅行、閱讀、運動等等。
- 彙整 vault 裡任意 Markdown 檔案的紀錄行。
- 用「圖示 + 欄名」自訂表頭，欄名和欄位數量都由你決定。
- 用 `;trip` 這樣的編輯器觸發詞快速插入紀錄。
- 用類似 Obsidian 搜尋的簡單語法篩選。
- 用 `hide-column` 依查詢隱藏指定欄位。
- 用 `group-by` 分組，並為同組後續列顯示可設定的佔位文字。
- 在目前表格內搜尋，不改變 query 結果。
- 長查詢可以拆成多行，繼續使用現有的 AND/OR 規則。
- 輸入 `@` 可列出並篩選目前 tag 的欄名。
- 用 `:left`、`:center`、`:right` 設定欄位對齊。
- 來源欄可隱藏、放在第一/最後一欄，也可顯示標題或連結圖示。
- 顯示每筆紀錄的來源，點擊可跳轉到原始行。
- 儲存格按 Markdown 渲染，`[[連結]]` 可點。
- 大表格分頁。
- 介面跟隨 Obsidian 語言設定（英文、簡體中文、繁體中文）。
- 純本機執行，不連網、不遙測。

## 安裝

### 社群外掛

1. 開啟 **設定 → 社群外掛**。
2. 選擇 **瀏覽**，搜尋 **OneLine**，安裝並啟用。

也可以在 [社群外掛目錄](https://community.obsidian.md/plugins/oneline) 查看。

### BRAT（測試版）

1. 安裝並啟用 [BRAT](https://github.com/TfTHacker/obsidian42-brat)。
2. 執行 **BRAT: Add a beta plugin for testing**。
3. 輸入 `phangky/obsidian-oneline`。
4. 在 **設定 → 社群外掛** 中啟用 **OneLine**。

### 手動安裝

1. 從最新 release 下載 `main.js`、`manifest.json`、`styles.css`。
2. 放進 `<Vault>/.obsidian/plugins/oneline/`。
3. 重新啟動 Obsidian。
4. 在 **設定 → 社群外掛** 中啟用 **OneLine**。

## 快速開始

### 1. 建立 Tag Profile

開啟 **設定 → OneLine → Tag profiles**，新增一個設定檔：

- **Tag**：`trip`
- **表頭**：`🌍目的地 | 📅日期 | 💰費用(RM):right | ⭐評分`
- **Trigger**：`trip`
- **插入模板**：`🌍${cursor} | 📅 | 💰 | ⭐`

表頭和插入模板會自動加上 `#標籤 |`，只填標籤後面的欄位。

表頭裡每段第一個 emoji 是欄位圖示，剩下的文字是欄名，也是查詢用的 key
（例如 `目的地:香港`）。

要試試下面的 `#food` 列，再新增一個設定檔：

- **Tag**：`food`
- **表頭**：`🍜菜名 | 📍地點 | 💰價格(RM):right | ⭐評分`
- **Trigger**：`food`
- **插入模板**：`🍜${cursor} | 📍 | 💰 | ⭐`

### 2. 在不同筆記裡新增紀錄

在任意筆記裡輸入 `;trip`，再按空格或 Enter：

```
;trip
```

OneLine 會把 token 替換成插入模板，並把游標放到 `${cursor}` 的位置：

```
#trip | 🌍 | 📅 | 💰 | ⭐
```

也可以直接寫紀錄行。同一個 tag 可以出現在任何筆記裡，一篇筆記可以有多列，也可以混用不同 tag。下面的筆記還包含第二個 food 設定檔裡的 `#food` 列：

**`Trips/香港之旅.md`**

```markdown
#trip | 🌍香港 | 📅2025-11-18 | 💰1200 | ⭐⭐⭐⭐
#food | 🥟點心 | 📍香港 | 💰60 | ⭐⭐⭐⭐
```

**`Trips/拉斯維加斯之旅.md`**

```markdown
#trip | 🌍拉斯維加斯 | 📅2026-01-20 | 💰4800 | ⭐⭐⭐
#food | 🍤鮮蝦雞尾杯 | 📍拉斯維加斯 | 💰150 | ⭐⭐⭐
```

**`Daily/2026-12-01.md`**

```markdown
#trip | 🌍古晉 | 📅2026-12-01 | 💰80 | ⭐⭐⭐⭐⭐
#trip | 🌍西連 | 📅2026-12-01 | 💰35 | ⭐⭐⭐⭐
#food | 🍜哥羅麵 | 📍古晉 | 💰8 | ⭐⭐⭐⭐⭐
#food | 🍲竹筒雞 | 📍西連 | 💰12 | ⭐⭐⭐⭐
```

上面的反引號只是展示格式。請把紀錄行直接寫進筆記；程式碼區塊內的紀錄行會被跳過。

### 3. 把紀錄顯示成表格

在彙整筆記裡另外加一個 `oneline` 程式碼區塊；紀錄行要放在這個區塊外面：

**`旅行儀表板.md`**

````
```oneline
#trip
```
````

來源欄預設顯示筆記標題（`香港之旅`、`拉斯維加斯之旅`、`2026-12-01`），這樣能直接看到同一張表來自多篇筆記。`#trip` 查詢會忽略 `#food` 列；查詢 `#food` 時它們才會出現在美食儀表板。

## 資料行格式

```
#tag | 欄位 1 | 欄位 2 | ...
```

- 去掉可選的清單/引用前綴（`- `、`> `、`1. ` 等）後，行首必須是已設定的 tag。
- 欄位分隔符是 `|` 或全形 `｜`。
- `[[連結|別名]]`、轉義 `\|`、行內程式碼、雙引號裡的分隔符不會被拆開。
- tag 不分大小寫，精確符合，不展開子標籤。
- 圍欄程式碼區塊、行內程式碼、YAML frontmatter、`%% 註解 %%`、`<!-- HTML 註解 -->`
  裡的行會被跳過。
- 欄位少於表頭時補空，多於表頭時忽略多餘部分，並在表格裡給出警告。
- 全部按純文字處理，不解析貨幣、評分或多值。

## 表頭與欄位

每個 Tag Profile 必須填寫完整設定檔。本文教學使用 `#trip` 和第二個 `#food` 設定檔；其他設定檔可以使用任意 tag 和欄位。例如：

```
#trip | 🌍目的地 | 📅日期 | 💰費用(RM):right | ⭐評分
#food | 🍜菜名 | 📍地點 | 💰價格(RM):right | ⭐評分
#reading | 📚書名 | ✍️作者 | ⭐評分 | 📝筆記
#haircut | ✂️髮型 | 📍理髮師 | 💰價格(RM):right | 📅日期
#workout | 🏋️運動 | 🔁組數 | ⏱時長 | 📅日期
```

設定檔必須同時有：**標籤**、**表頭**、**觸發詞**、**插入模板**。缺少任何一項都會報錯，且該設定檔不會用於表格或觸發詞。觸發詞最多 **20 個字元**。

欄位完全自訂：欄名和欄位數量都可以自行決定，沒有固定上限；欄位很多時表格會橫向捲動。

在設定檔編輯視窗裡只填標籤後面的欄位；儲存時會自動加上 `#標籤 |`。

規則：

- 第一段是 tag。
- 後面的每一段是一欄。
- 第一個 emoji 是圖示，其餘是欄名。
- 欄名不能含空格、`:` / `：`、`|` / `｜`，同一 tag 內不能重複。
- 單位寫在表頭時不要加空格：用 `費用(RM)`，不要寫 `費用 (RM)`。
- 在欄名末尾加 `:left`、`:center` 或 `:right` 可設定對齊；後綴不會出現在顯示名稱和查詢 key 中。
- 保留字：`per-page`、`sort`、`limit`、`hide-column`、`group-by`、`source`。
- 非法表頭會在設定頁報錯並跳過。

## 觸發詞

觸發詞會在輸入時插入紀錄模板。它和表頭放在同一個 Tag Profile 裡。

- **前綴**：全域一個符號，預設 `;`。可以在設定裡改成 `:`。不允許字母、數字、空白和 Markdown 保留字元。
- **Trigger**：前綴後面的關鍵詞。`trip` 對應 `;trip`。
- **插入模板**：標籤後面的欄位。用 `${cursor}` 指定游標位置；不寫就放在末尾。標籤會自動加上。

行為：

- 輸入 `;trip` 後再輸入分隔符（空格、Enter、`|` 等），token 會被替換，分隔符保留。
- 輸入前綴和部分 trigger（例如 `;t`）會顯示帶預覽的候選；按 Enter 或 Tab 立即插入。
- 前綴必須在行首或空白之後。`abc;trip` 不會展開。
- trigger 不分大小寫。
- 觸發詞只在編輯器裡工作，閱讀視圖不觸發。
- 程式碼區塊、行內程式碼、YAML frontmatter、`%% 註解 %%`、`<!-- HTML 註解 -->` 裡不觸發。
- 關閉 **Auto-expand** 後，只能用 **Expand trigger** 指令。
- `Ctrl+Z` 一步復原插入。

在設定檔編輯視窗裡點 **Generate from header**，會自動產生對齊的插入模板，並在第一欄放 `${cursor}`。

## 查詢語法

在 `oneline` 程式碼區塊裡寫查詢：

````
```oneline
#tag [條件...] [hide-column:欄1,欄2] [group-by:欄] [per-page:N]
```
````

所有非空行會用空格連接成一條查詢；空行忽略。第一個 token 必須是 tag；出現第二個 `#tag` 會報錯。

下面的範例使用快速開始裡的 `trip` 設定檔；同樣的語法也適用於 `food` 設定檔。

### 查詢指令

| 指令 | 用途 | 範例 |
|---|---|---|
| `per-page:N` | 每頁筆數 | `per-page:20` |
| `hide-column:欄1,欄2` | 隱藏資料欄 | `hide-column:費用(RM),評分` |
| `group-by:欄` / `group-by:source` | 依一個欄或來源筆記分組 | `group-by:日期`、`group-by:source` |

### 條件

| 寫法 | 含義 |
|---|---|
| `#trip` | 該 tag 的全部紀錄 |
| `香港` | 任意資料欄包含 `香港` |
| `目的地:香港` | `目的地` 欄包含 `香港` |
| `日期:2025-11-18` | `日期` 欄包含 `2025-11-18` |
| `目的地:香港 日期:2025-11-18` | 不同欄：AND |
| `目的地:香港 目的地:拉斯維加斯` | 同一欄：OR |
| `目的地:香港 -目的地:拉斯維加斯` | `-` 表示排除 |
| `目的地:"香港 市區"` | 值含空格時用引號 |
| `目的地:[[香港 市區]]` | `[[wikilink]]` 裡面的空格保留 |

比對方式是不分大小寫的**子字串**比對。裸詞會搜尋所有資料欄，但不搜尋 tag 和表頭。

### 隱藏欄位

用 `hide-column` 在這張表裡隱藏一個或多個資料欄。隱藏的欄仍然參與篩選。

````
```oneline
#trip hide-column:費用(RM),評分
```
````

也可以重複寫：

````
```oneline
#trip hide-column:費用(RM) hide-column:評分
```
````

- 欄名不分大小寫。
- 多個欄用逗號或全形逗號分隔。
- 欄名本身含逗號時，用引號作為單一欄名：`hide-column:"Price,People"`。
- 未知欄、空值或 `-hide-column` 會產生警告並被忽略。
- 來源欄由 **設定 → OneLine → 來源 → 位置** 控制，不受 `hide-column` 影響。
- 在 `hide-column:` 或逗號後面輸入 `@` 可以開啟欄名建議；選取後只插入欄名，不插入冒號。

### 分組

用 `group-by` 依一個資料欄或內建來源筆記分組：

````
```oneline
#trip group-by:日期
#trip group-by:source
```
````

每組第一列顯示 group 值；同組後續列顯示重複佔位文字（預設 `.`）。仍然是普通 Markdown 表格儲存格。

- group 依值第一次出現的順序排列；組內保持原順序。
- 只允許一個 `group-by` 欄；重複會出現 warning。
- `group-by` 欄不能被隱藏；衝突的 `hide-column` 會被忽略並給出 warning。
- 空 group 值預設顯示 `（無組別）`；可在 **設定 → OneLine → 分組** 修改括號內文字。
- 同組重複文字也在同一設定群組裡修改。
- 分頁從 group 中間開始時，新頁第一列會重新顯示 group 值。
- `group-by:source` 表示依來源筆記分組，關鍵字始終是英文 `source`，不隨介面語言翻譯。分組鍵使用完整來源路徑；首列顯示筆記標題；Source 欄被隱藏時會自動顯示。即使 Source 標籤設為連結圖示，source 分組首列也會顯示筆記標題。
- 在 `group-by:` 後輸入 `@` 可以選取欄名；候選中還會提供本地化的「來源」選項，選取後插入 `source`。

啟用分組時，結果計數旁會顯示 `group-by:欄名` 或 `group-by:source`。

分組只改變表格的顯示方式：把相同 group 值的列排在一起，同組後續列顯示佔位文字。它不會使用 HTML `colspan` / `rowspan`，不會注入 CSS，也不會執行額外腳本；原始紀錄不會被修改，表格仍然是普通 Markdown 表格。列順序會變化，讓相同 group 值相鄰。

![依日期分組](assets/screenshots/group-by-date.zh-TW.png)

### 欄名建議

在查詢第一行或後續任意條件行輸入 `@`，會列出該 tag 的所有欄名；繼續輸入
`@目的地` 可篩選。按 Enter 或 Tab 選取後插入 `目的地:`。輸入 `-@` 會插入
`-目的地:` 這樣的排除條件。`@` 只在 `oneline` 程式碼區塊內生效，不屬於查詢語法。

### 範例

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
#trip 目的地:香港 -目的地:拉斯維加斯
```
````

## 設定

設定分為 **Tag profiles**、**表格顯示**、**分組（group-by）**、**來源**、**觸發詞**、**掃描** 六組。

| 設定 | 預設 | 說明 |
|---|---|---|
| Tag profiles | 空 | 管理 tag、表頭、觸發詞、插入模板 |
| 表格標題 | 膠囊 | 選擇關閉、膠囊、行內或兩行 |
| 表頭樣式 | 跟隨主題 | 跟隨主題、分格、極簡或無背景 |
| 來源：位置 | 第一欄 | 不顯示、第一欄或最後一欄 |
| 來源：表頭 | 自動（`🔗 來源`） | 自訂表頭文字；留空則跟隨介面語言 |
| 來源：內容 | 筆記標題 | 筆記標題或連結圖示 |
| 來源：標題顯示 | 截斷 | 長標題截斷、換行或顯示完整標題 |
| 隱藏儲存格內的欄位圖示 | 關 | 去掉儲存格裡重複的欄位圖示；表頭圖示保留 |
| 分組：空分組文字 | 自動（`無組別`） | `group-by` 遇到空 group 值時括號內顯示的文字；留空則跟隨介面語言 |
| 分組：同組重複文字 | `.` | `group-by` 同一組後續列顯示的文字 |
| 每頁筆數 | 20 | 選擇 10、20、30、50、100 或 200；可被 `per-page:N` 覆寫 |
| 前綴 | `;` | 全域觸發符號，可改為 `:` |
| 自動展開 | 開 | 輸入分隔符時自動替換 |
| 掃描範圍 | 整個 vault | 整個 vault、只掃描選定資料夾、或排除選定資料夾 |
| 重建索引 | — | 手動重新掃描 |

修改 tag 或表頭會重建索引；只改觸發詞/插入模板不會重掃 vault。

資料夾透過可搜尋的視窗選擇；包含子資料夾。選擇 **只掃描這些資料夾** 但清單為空時，不會掃描任何檔案，直到新增一個資料夾。

## 索引如何運作

- Obsidian 載入完成後，外掛在本機建立索引。
- 先用 Obsidian 的 metadata cache 預先篩選檔案，再讀取命中的筆記。
- 檔案變動會 debounce 後再更新索引。
- 已開啟的表格會自動重新渲染。
- 紀錄順序：檔案路徑字母序，再依行號升序。

## 隱私

OneLine 完全在本機執行。

- 不連網。
- 不收集遙測。
- 不會讀取 vault 之外的檔案，也不會把內容傳送到任何地方。

## 相容性

- Obsidian 1.8.7 或更高。
- 桌面與行動裝置（`isDesktopOnly: false`）。

## 語言

介面跟隨 Obsidian 的語言設定。支援英文、簡體中文和繁體中文；其他語言回退英文。

## 限制

- 不支援排序、`sort:`、`limit:`、點擊表頭排序。
- 不解析貨幣、評分、多值、日期。
- 不匯出 CSV，不能在表格裡編輯。
- 一個程式碼區塊只渲染一張表。
- 一個 tag 只能有一個觸發詞（不支援別名）。
- 原始資料行在筆記裡保持可見。
- `oneline` 查詢區塊不支援 remark / 註解語法。

## 疑難排解

**表格是空的。**

- tag 在 **Tag profiles** 裡設定了嗎？
- 紀錄行（去掉清單/引用前綴後）是以 `#tag` 開頭嗎？
- 行裡有 `|` 或 `｜` 嗎？
- 行是不是在程式碼區塊、frontmatter 或註解裡？這些會被跳過。

**欄位錯位了。**

- 檢查欄位數量。少補空、多忽略；表格會顯示檔案和行號警告。

**搜尋結果不符合預期。**

- 是不分大小寫的子字串比對。`目的地:香港` 也會命中 `香港 市區`。多加條件縮小範圍。

**觸發詞沒有展開。**

- 前綴是在行首或空格之後嗎？
- 是不是在程式碼區塊、行內程式碼、frontmatter 或註解裡？
- trigger 後面輸入分隔符（空格、Enter、`|`）了嗎？
- **Auto-expand** 關了嗎？關了就使用 **Expand trigger** 指令。
- Tag Profile 裡同時填了 trigger 和插入模板嗎？

**改了設定但表格沒更新。**

- 等 debounce 結束，或重新開啟筆記；也可以點 **重建索引**。

## 專案狀態

這是我個人在用的專案，開源出來看看是否對別人也實用。歡迎提出 issue；PR 會盡力審查，但不承諾時間，也沒有固定功能路線圖。

這個專案在開發過程中使用了 AI 輔助；發佈行為有自動化測試與手動驗證覆蓋。

## 貢獻

歡迎提出 issue 和 PR。PR 會盡力審查，但不承諾時間，也沒有固定功能路線圖。開始前請先讀 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 開發

需求 Node.js 22.12 或更高。

```bash
npm install
npm run dev      # 監看建置
npm run build    # 正式建置
npm run lint
npm test
```

本機測試：

1. 把 `main.js`、`manifest.json`、`styles.css` 複製到
   `<Vault>/.obsidian/plugins/oneline/`。
2. 重新啟動 Obsidian 並啟用 **OneLine**。

詳見 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 發佈流程

1. 更新 `manifest.json` 與 `package.json` 的版本。
2. 在 `versions.json` 裡加入新版本和最低 Obsidian 版本。
3. 提交後建立與版本完全一致的 tag（不要 `v` 前綴）：

   ```bash
   git tag 0.4.0
   git push origin 0.4.0
   ```

4. release workflow 會自動建置，並建立一個 draft release，附上
   `main.js`、`manifest.json`、`styles.css`。
5. 到 GitHub 發佈該 draft。

## 授權

[MIT](LICENSE)

## 致謝

專案最初基於官方的
[Obsidian sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin)。
