/**
 * 班網教師專區代理 v2.33（Google Apps Script）── ClassOS v3.5 Phase A＋班級商店兌換＋兌換券執行＋🧪 創造提案＋🔒 兌換條件把關＋🪑 排座＋📰 校刊挑選＋🌌 自學星圖＋🧭 輔導紀錄
 * 取代 apps-script-update-proxy.gs（v1 只有一鍵更新）。
 *
 * ── v2.33 升級步驟（2026-12-22，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權、不必新增指令碼屬性。
 *   v2.33 調整（🧭 輔導紀錄）：不再讀寫「原撰寫者」（老師裁定只有一人使用；前端還送 by 也會忽略）；個案表改名「🧭 個案輔導」，錯誤訊息跟著換。
 *
 * ── v2.34 升級步驟（2026-12-23，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權、不必新增指令碼屬性。
 *   v2.34 新增（學習報告「✏️ 線上加強練習」）：pr_pull／pr_push（學生座號＋查詢碼換憑證，不驗教師口令）、pr_health（免口令，只回能不能讀資料庫）。
 *   紀錄先放暫存區 pr:<卷>:<座號>，由 soFlush 落地到 Notion「✏️ 加強練習紀錄」。要停用：指令碼屬性 PR_PAUSED＝1。
 *
 * ── v2.32 升級步驟（2026-12-22，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權、不必新增指令碼屬性。
 *   v2.32 新增（教師專區「🧭 輔導紀錄」，全部驗教師口令）：counsel_load／counsel_student／counsel_save／counsel_mark／counsel_case。
 *   若回「讀不到🗣️輔導談話紀錄」：Notion 打開該資料庫 → ⋯ → 連線 → 加入代理用的整合。
 *
 * ── v2.31 升級步驟（2026-12-20，約 1 分鐘）──
 *   照 v2.30 的步驟：整份貼上 → 部署 → 管理部署作業 → 編輯 → 版本選「新版本」→ 部署（網址不變）。
 *   v2.31 新增（FQ 線，自學星圖第 6 區「校本」）：百鍊之塔加「校本・成語階」（xb，一關一層，層號寫在關卡 tower 欄；
 *   題池＝該關配合題拆題＋純文字選擇題，rules.mjs towerPool 區塊重新產生）；so_push 照收 ["t","xb",層,種子,10 個原始字母,用時秒,快答次數,10 個 key]；
 *   「💾 自學進度」校本列「百鍊塔」欄寫 {"xb":[…]}；教師專區 orbit_class／orbit_student 的 tower 多一階 xb；
 *   修正：orbit_class 讀 index.json 時保留關卡 tower 欄（社會、校本塔層名之前在教師專區是空的）。
 *   是非題（答案 ○／×）、看圖題（選擇題帶圖片）照原本的判題流程（soJudge_ 比對答案字串），不用另改。
 *
 * ── v2.30 升級步驟（2026-12-16，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.30 新增（FK 線教師專區改版）：orbit_class 多回座號名單（只有座號）——bsTop[].seats（本週拿到、還沒克服）／bsTop[].ok（已克服）、
 *   tower[].who（停在各層的座號，who[0]＝玩過但還沒過任何一層）／tower[].none（沒玩過）、week[座號].u（本週三種練習回合數合計）。
 *   彙整仍由 classview.mjs 自動產生區塊；其他動作不變。
 *
 * ── v2.29 升級步驟（2026-11-28，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.29 新增（自學星圖 P3 第⑤a 步，P3 SPEC §13.4）：百鍊之塔加國語・字詞階（ch）、社會・常識階（so）。so_push 收
 *   ["t", 階, 層, 種子, 10 個原始字母, 用時秒, 快答次數, 10 個題目 key]；國社判對錯靠題號＋原始字母（rules.mjs 的 towerScoreBank），
 *   題池＝班網題本檔＋index.json 用 towerPool 建好、只快取 {層號:{key:正解}}（so:tp:<題本>，6 小時；讀不到題本＝吃掉 seq 不算）。
 *   ch 只收國語題本那一格、so 只收社會、ma 只收數學；未開放層不收（依序開放，中間題池不到 10 題的層跳過）。
 *   落地：「💾 自學進度」國語列「百鍊塔」欄寫 {"ch":[…]}、社會列寫 {"so":[…]}、數學列只寫 {"ma":[…]}（不新增欄位）。
 *   教師專區 orbit_class 的 tower 改成三階陣列、orbit_student 的 tower 改成 {ch, ma, so}。
 *
 * ── v2.28 升級步驟（2026-11-28，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.28 新增（自學星圖 P3 第④步，P3 SPEC §5）：百鍊之塔・數學算力階。so_push 收 ["t", 階, 層, 種子, 10 個選項, 用時秒, 快答提醒次數]，
 *   代理用 rules.mjs 的 towerFloor 以同一個種子重算判對錯；塔紀錄存 so:tw:<座號>（{ma:[最高過層, 各層最佳秒…]}），
 *   落地寫進「💾 自學進度」數學題本那一列的「百鍊塔」欄；wr 多第 4 格（本週塔層次）；so_login／so_pull／so_push 多回 tw。
 *   教師專區 orbit_class／orbit_student 多回百鍊塔各層人數與層次。
 *
 * ── v2.27 升級步驟（2026-11-28，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.27 新增（自學星圖 P3 第③步，P3 SPEC §4）：教師專區「自學星圖」分頁用的 orbit_class（全班）、orbit_student（個人，seat），
 *   **要教師口令**（動作名刻意不用 so_ 開頭）；彙整用 classview.mjs 自動產生區塊。只回座號與數字，結果快取 60 秒。
 *
 * ── v2.26 升級步驟（2026-11-28，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.26 新增（自學星圖 P3 第②步，P3 SPEC §3.3）：島心試煉＋寶箱新條件（rules.mjs 區塊重新產生）；so:me 多記 days（最近 14 個有自學的日子）、
 *   cw（本週到期卡挑戰／通過次數）、wr（本週課後／島心回合數，跨週歸零）；so_login／so_pull／so_push 多回 days（前台畫本週七格）。
 *   （v2.25＝體驗帳號：自己的座號＋體驗碼。）
 *
 * ── v2.24 升級步驟（2026-11-18，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.24 修正（自學星圖壓力測試第 2 輪新發現，P2 SPEC §15）：自學紀錄的題數／答對數／用時分改由「接好後的作答明細」逐行重算，
 *   不再拿暫存格累計直接覆寫——暫存格當天中途被逐出（>400KB）或清掉後，原本會把 Notion 題數蓋成只剩之後做的題數。
 *
 * ── v2.23 升級步驟（2026-11-18，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.23 修正（自學星圖 54 台壓力測試第 1 輪，P2 SPEC §15）：落地改每格最多 5 分鐘一次、Notion 呼叫間隔 0.4 秒；
 *   上傳鎖裡少 3 次屬性讀寫（排行摘要改一人一本一格 so:sm:、觸發器檢查移出鎖外），回覆分開記 lockWait／lockMs；
 *   登入時缺的各本一次從 Notion 讀回（被擋等一下再查）；落地每天累計耗時記在 so:run:<日期>；紀錄落地防重複接行。
 *
 * ── v2.22 升級步驟（2026-11-17，約 1 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必再授權。
 *   v2.22 修正：自學星圖配合題改逐對判（前台一對送一筆事件，選項只帶那一對）；一題最多發兩張秘笈卡（P1 §9 第 4 項）。
 *
 * ── v2.21 升級步驟（2026-11-17，約 3 分鐘）──
 *   全選覆蓋 → 上方函式選單選「authorize」→ 執行 → 跳出授權視窗按「允許」（這版多一項「管理觸發器」權限，落地要用）
 *   → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。
 *   壓力測試期間另在指令碼屬性加 SO_TEST_KEY（AI 在對話裡給一次）；測完刪掉。SO_SECRET 代理自己產生，不必設。
 *   v2.21 新增（SPEC_自學星圖_P2前台與線上紀錄.md §5–§6，不驗教師口令）：so_login／so_pull／so_push／so_rank／so_test_clear，
 *   暫存區（指令碼屬性 so:*）＋時間觸發器 soFlush 每分鐘落地到 Notion「💾 自學進度」「🛰️ 自學紀錄」。
 *   觸發器沒工作 10 分鐘或過 17:00 全部落地完會自己刪掉，下次有學生上傳再自己建。要暫停：指令碼屬性 SO_PAUSED＝1。
 *   ⚠️ 檔尾「rules.mjs（自動產生）」區塊由 scripts/build-so-proxy.mjs 產生，不要手改。
 *
 * ── v2.20 升級步驟（2026-11-08，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.20：校刊入選只記亮點、不加班幣（老師 2026-11-08：只給學校獎勵＝獎狀＋家長會禮券），紀錄庫金幣影響＝0（週結略過）。
 *
 * ── v2.19 升級步驟（2026-11-08，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.19 新增：yearbook_mark 繳交成功後，每篇入選作品在「📝 班經與學習紀錄庫」寫一則亮點
 *   「作文〈題目〉獲選校刊（115上）」金幣 +20（固定獎勵表・比賽獲獎校內），事件id＝yb:<作文列id> 防重複；
 *   重交時被換掉的作品不自動扣回，回傳 coinWarn 請老師到紀錄庫處理（U63）。已入選其他學期的作品不可再交。
 *
 * ── v2.18 升級步驟（2026-11-08，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.18 新增：📰 校刊「✨ 一鍵微修」yearbook_polish（把老師目前的底稿寫進「校刊微修建議」欄＝〔待微修〕，回讀核對）；
 *   yearbook_list 多回 polish（該欄全文）。Claude Code「校刊微修」skill 寫回建議，頁面紅綠對照逐篇採用。
 *
 * ── v2.17 升級步驟（2026-11-08，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.17 新增：📰 校刊挑選 yearbook_list（讀本學年作文批改列＋名冊姓名）／yearbook_mark（繳交後回寫「校刊投稿」「校刊定稿」並回讀核對）。
 *
 * ── v2.16 升級步驟（2026-11-08，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.16（老師 11/08 要求）：①封存名加上這份座位開始使用的時間，例「座位表（十一月）2026-11-08-0126」，方便查版本；
 *   ②seat_get 另回 archives（所有封存座位表，新→舊）給排座頁「📂 從封存的座位表開始」；archivePreview＝確認框顯示的封存名。
 *   部署後送 {"action":"version"} 回 2.16 才算新版上線。
 *
 * ── v2.15 升級步驟（2026-11-08，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.15 修正（老師 11/08 回報）：座位表封存名改用「現行座位表是哪個月寫進去的」（Notion 該列最後編輯時間，臺北時間），
 *   不再用「套用日的上個月」——同月微調不會再把十一月的座位誤標成「座位表（十月）（2）」。seat_get 另回 archiveLabel 給確認框顯示（v2.16 改成 archivePreview）。
 *   部署後送 {"action":"version"} 回 2.15 才算新版上線。
 *
 * ── v2.14 升級步驟（2026-11-07，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.14 新增（排座頁，DJ 線 SPEC_座位編排.md §6，驗教師口令）：
 *   ① seat_get → 讀名冊（座號、姓名、性別）、「座位表」列、「🪑 座位條件」有效列；
 *   ② seat_apply → 驗格式（座號在名冊、無重複、人數相符，不合就整筆不寫）→ 舊座位表封存成「座位表（X月）」
 *      → 寫新「座位表」並回讀 → 條件比對（新增建列、不在清單的改「已取消」，不刪列）→ 觸發班網同步。
 *   健康類（需坐前面）只存老師電腦瀏覽器，收到就整筆拒絕。
 *   若回「讀不到🪑座位條件」：Notion 打開該資料庫 → ⋯ → 連線 → 加入代理用的整合。
 *   另加 version（免口令、只回版本號）：部署後送 {"action":"version"} 回 2.14 才算新版上線。
 *
 * ── v2.13 升級步驟（2026-10-18，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.13 新增（班網錯題紀錄表上雲端，BY 線）：
 *   ① SYNC_KEYS 多一個「quizErrors.draft.v1」（錯題登記，只有座號與扣分、無姓名）→ 已配對的電腦自動跨電腦同步；
 *   ② quiz_exams（驗教師口令）→ 讀 Notion「📝 平時卷」各頁內文的考卷 JSON（含答案，只回給輸入口令的老師），
 *      錯題表不必再從雲端硬碟匯入考卷檔；同時回指令碼屬性目前用量（usage，字元數，上限約 500KB）。
 *   若回「讀不到📝平時卷」：Notion 打開該資料庫 → ⋯ → 連線 → 加入代理用的整合。
 *
 * ── v2.12 升級步驟（2026-10-12，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.12 新增（集資捐款一句話入帳，SPEC_班級經濟機制.md §2-2b）：
 *   沒有附件、且「捐／捐款／集資」後面直接接數字的句子（例「座號25 捐 50 幣」）→ 寫進收件匣後立刻丟
 *   repository_dispatch「r19-submit」→ 班網 r19-donations.yml（f47）約 1 分鐘內入帳。
 *   觸發失敗不影響送出，整點排程照舊當備援；重送由 f47 的「同人同目標同日同額 → 待審」擋，不會重複扣幣。
 *
 * ── v2.11 升級步驟（2026-10-09，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.11 新增（班級管理系統檢核台跨電腦同步，class-manager/docs/設計計畫_跨電腦同步與每週統計.md §2）：
 *   ① sync_pair（驗教師口令）→ 回「裝置憑證」（首次自動產生，存指令碼屬性 SYNC_SECRET）；
 *   ② state_get／state_put（只驗裝置憑證、不驗口令）→ 讀寫檢核台狀態副本（指令碼屬性 CMS_*，只含座號與狀態、無姓名）。
 *   憑證只能讀寫 SYNC_KEYS 白名單裡的檢核台狀態，不能加扣幣、不能送任務；
 *   外洩或要全部重新配對時：專案設定 → 指令碼屬性 → 刪掉 SYNC_SECRET（各電腦回教師專區輸入口令即重新配對）。
 *
 * ── v2.10 升級步驟（2026-09-29，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.10 新增（R13 作品入庫程式化，SPEC_R13作品入庫腳本.md）：
 *   ① 收件匣「附件」改用老師上傳時的原檔名（舊版一律叫「附件1／附件2」，程式看不到檔名裡的座號）；
 *   ② 有附件且句中有「作品／佳作」→ 寫進收件匣後立刻丟 repository_dispatch「r13-submit」→ 班網 r13-works.yml（f37）約 1 分鐘內入庫。
 *   觸發失敗不影響送出，整點排程照舊當備援；重送由 f37 的（座號×作品×日期）防重複鍵擋。
 *
 * ── v2.9 升級步驟（2026-09-28，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）。不必新增指令碼屬性。
 *   v2.9 新增：收班送出的課堂事件包（首行 #CM-EVENTS）寫進收件匣後，立刻用既有 GH_TOKEN 丟
 *   repository_dispatch「r18-submit」→ 班網 cm-events.yml 約 1 分鐘內入庫（f35 execute）。
 *   原因：GitHub 整點排程實測每天 10 次只觸發 1 次（9/25、9/28），事件包常要等到隔天。
 *   觸發失敗不影響送出（收件匣已寫入），整點排程與週五週結前的補跑照舊當備援；重送同包由 f35 事件 id 擋重複。
 *
 * ── v2.8 升級步驟（2026-09-20，約 2 分鐘）──
 *   全選覆蓋 → 部署 → 管理部署作業 → 鉛筆 → 版本「新增版本」→ 部署（沿用原網址）
 *   v2.8 新增「開放期間」閘門：🏪 商店新增日期欄「開放期間」（起／迄可只填一邊，空白＝常態開放），
 *   起日未到或迄日已過的品項 → redeem_request 直接拒絕、approve_redeem 再驗一次。
 *   班網 store.json 也會把未開放的品項整列濾掉（產生端過濾，U42），但那是櫥窗；這裡才是真的關。
 *
 * ── v2.6 升級步驟（2026-09-12，約 2 分鐘）──
 *   本檔全部內容貼到 Apps Script 取代舊碼 →「部署」→「管理部署作業」→ 編輯 → 版本選「新版本」→ 部署（沿用原網址）。
 *   不必新增指令碼屬性、不必改 Notion。
 *   v2.6 修的是一個會讓學生誤會的漏洞（2026-09-12 抽查座號9 發現）：
 *     **redeem_request 原本完全沒驗餘額**（只有核可時才驗），學生可以連送總額超過餘額的申請
 *     （餘額 152，待處理 30＋100＋60＝190），畫面上每一項都還顯示「我要兌換」，看起來像可以無限買。
 *     → 改為「可用餘額＝餘額 − 待處理申請合計」把關（0 幣品項不占額度；餘額查不到一律擋）。
 *     → list_redeems 對待處理列多回 `balance`／`pending_sum`／`overspend`，教師端直接標紅。
 *   v2.6 另補：代理寫進帳本的列（兌換扣款／退費／提案 XP）**補上「週次」**——原本一律空白，
 *     那些錢在存摺與學習報告的週視圖裡會落在「無週次」。週次取班網 weeks.json（快取 6 小時），
 *     查無（假期）就留空，不自行推算。
 *
 * ── v2.5 升級步驟（2026-09-10，約 2 分鐘）──
 *   本檔全部內容貼到 Apps Script 取代舊碼 →「部署」→「管理部署作業」→ 編輯 → 版本選「新版本」→ 部署（沿用原網址）。
 *   不必新增指令碼屬性；代理 integration 需讀得到「📝 班經與學習紀錄庫」「🧹 班級工作分配」（繼承 🏫 班級經營中心分享即可）。
 *   v2.5 新增把關（SPEC_兌換條件自動把關.md；條件全在伺服器端判斷，force 不能繞過）：
 *     XP 門檻：🏪 商店「解鎖總XP／解鎖貢獻XP」→ redeem_request 拒絕、approve_redeem 再驗、list_redeems 回 blocked/reason
 *     🧹 免打掃一次券：兌換當週打掃未達標不能換；只限核可後下一週用、一人一週一張、同組同一天一人
 *       → use_privilege 擋、list_privileges 回 usable/reason
 *
 * ── v2.4 升級步驟（2026-09-10，約 5 分鐘）──
 *   ① Notion 打開「🏫 班級經營中心 → 🧪 創造提案」→ 右上「…」→「連結」→ 加入代理（與 GitHub 同步）用的 integration。
 *   ② 本檔全部內容貼到 Apps Script 取代舊碼 →「部署」→「管理部署作業」→ 編輯 → 版本選「新版本」→ 部署（沿用原網址）。
 *   ③ 指令碼屬性不必新增。沒做 ① 時：學生頁會顯示「系統忙碌（提案查詢 404）」、教師專區會提示去加連結。
 *   v2.4 新增 action（SPEC_創造提案線上版.md）：
 *     學生（座號＋查詢碼）：proposal_get／proposal_save／proposal_submit
 *     教師（口令）：proposal_list／proposal_review_plan／proposal_review_result
 *
 * 功能（單一 Web App，doPost 依 action 分派）：
 *   - submit_task   ：一句話 → 建 Notion「📥 任務收件匣」頁
 *   - upload_file   ：base64 檔案 → 存 Google Drive 指定資料夾 → 回傳連結
 *   - list_tasks    ：查收件匣最近 N 筆（教師專區任務狀態清單用）
 *   - trigger_sync  ：觸發 GitHub Actions repository_dispatch（一鍵更新班網）
 *   - redeem_request：學生在小小銀行送出商店兌換申請（以座號＋查詢碼驗證，不需教師口令）
 *   - list_redeems  ：查兌換申請（教師專區處理與明細查詢用）
 *   - approve_redeem：核可申請 → 自動建帳本「消費」列扣幣＋商店庫存 −1 ＋申請設「已完成」
 *                     ⚠️ v2.3 起「所有分類」（特權與小物）一律寫「剩餘次數」＝商店「使用次數」
 *                     （空白＝1），該列即成為學生的券，全部出現在教師專區「兌換券執行」。
 *                     v2.2 只發特權類，文具／食物兌換券核可後不會出現，老師無從執行。
 *   - reject_redeem ：駁回申請（填原因）
 *   - list_privileges ：查兌換券（holding＝剩餘>0；history＝已用完/作廢/已退款）
 *   - use_privilege   ：學生執行 → 剩餘 −1、已使用 +1、追加使用紀錄（同日重複扣需 force）
 *   - undo_privilege  ：誤按還原（剩餘 +1、已使用 −1）
 *   - void_privilege  ：作廢（剩餘歸 0，填原因；不退幣）
 *   - refund_privilege：退費（剩餘歸 0＋帳本回補正數＋商店庫存 +1＋狀態改「已退款」）
 *
 * 資安原則：
 *   - 教師動作口令一律放 POST body，禁止放 URL query（doGet 僅保留舊版相容一版後移除）。
 *   - redeem_request 是唯一的學生動作：以 座號＋查詢碼 對名冊驗證，品項與價格一律以
 *     Notion 商店為準（不信任前端送來的價格），且每人同時最多 3 筆待處理申請。
 *   - 代理不記錄口令；GitHub/Notion token 只存在指令碼屬性，不進前端。
 *
 * 部署步驟（升級自 v2 約 5 分鐘）：
 * 0. ⚠️ v2.3 新增：到 Notion「🛒 兌換申請」的「狀態」欄位加一個選項「已退款」（退費用），
 *    沒有這個選項時退費會失敗。
 * 1. 開 https://script.google.com → 開啟原代理專案 → 貼上本檔全部內容取代舊碼。
 * 2. 指令碼屬性維持五筆不變（PASSWORD / GH_TOKEN / NOTION_TOKEN / INBOX_DB_ID / UPLOAD_FOLDER_ID）。
 *    ⚠️ 兌換功能需要 Notion integration 能存取 👥 學生名冊、🏦 班級銀行帳本、🏪 班級商店、
 *    🛒 兌換申請 四個資料庫——若當初只分享了「📥 任務收件匣」，請到 Notion 各資料庫
 *    「…」→「連結」把同一個 integration 加進去（或直接分享「🏫 班級經營中心」整頁）。
 * 3. 「部署」→「管理部署作業」→ 編輯 → 版本選「新版本」→ 部署（沿用原網址）。
 *
 * 前端呼叫約定：POST，Content-Type 用 text/plain（避免 CORS preflight），
 * body 為 JSON 字串 { action, pw, ...參數 }。回應一律 JSON { ok, ... } 或 { ok:false, error:"白話訊息" }。
 */

const REPO = "flyshan2010/class-website";
const PROXY_VERSION = "2.34"; // 每次升版改這裡；action「version」免口令回這個值，部署後用它確認新版已上線
const NOTION_VERSION = "2022-06-28"; // 收件匣沿用（database_id 端點）
const NOTION_VERSION_DS = "2025-09-03"; // 兌換流用（data_sources 端點，與 sync-notion.mjs 相同）
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB/檔
const MAX_PENDING_PER_SEAT = 3; // 每位學生同時待處理申請上限

// 兌換流相關 data source ID（與 scripts/sync-notion.mjs 的 DS 表一致；非機密）
const DS_ROSTER = "ad232b7a-c7f8-4a68-b224-5b2d5b16599a"; // 👥 學生名冊
const DS_BANK = "1868a25d-f4e8-4952-9181-75bc2e349aa9"; // 🏦 班級銀行帳本
const DS_STORE = "9e421ad0-0312-423d-b870-867b019b23d8"; // 🏪 班級商店
const DS_REDEEM = "f4c697c6-7c27-4d20-b54a-febac0fc5d64"; // 🛒 兌換申請

// ---------- 入口 ----------

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: "資料格式錯誤，請重新整理頁面再試" });
  }

  const props = PropertiesService.getScriptProperties();

  try {
    // v2.14：版本查詢（免口令、不含任何資料）——部署後 AI 自己 curl 確認新版上線，不必用口令
    if (body.action === "version") return out_({ ok: true, version: PROXY_VERSION });

    // 學生動作：不驗教師口令，改以 座號＋查詢碼 對名冊驗證
    if (body.action === "redeem_request") return out_(redeemRequest_(props, body));
    if (body.action === "proposal_get") return out_(proposalGet_(props, body));
    if (body.action === "proposal_save") return out_(proposalWrite_(props, body, false));
    if (body.action === "proposal_submit") return out_(proposalWrite_(props, body, true));

    // 🌌 自學星圖（v2.21）：只驗登入憑證，不驗教師口令
    if (String(body.action || "").indexOf("so_") === 0) return out_(soRoute_(props, body));

    // ✏️ 學習報告線上加強練習（v2.34）：驗座號＋查詢碼或登入憑證，不驗教師口令
    if (String(body.action || "").indexOf("pr_") === 0) return out_(prRoute_(props, body));

    // 檢核台同步（v2.11）：只驗裝置憑證，不驗教師口令（投影頁沒有口令可用）
    if (body.action === "state_get") return out_(stateGet_(props, body));
    if (body.action === "state_put") return out_(statePut_(props, body));

    const pw = props.getProperty("PASSWORD");
    if (!pw) return out_({ ok: false, error: "尚未設定指令碼屬性 PASSWORD" });
    if ((body.pw || "") !== pw) return out_({ ok: false, error: "口令錯誤" });

    switch (body.action) {
      case "submit_task":  return out_(submitTask_(props, body));
      case "upload_file":  return out_(uploadFile_(props, body));
      case "list_tasks":   return out_(listTasks_(props, body));
      case "trigger_sync": return out_(triggerSync_(props));
      case "list_redeems":   return out_(listRedeems_(props, body));
      case "approve_redeem": return out_(approveRedeem_(props, body));
      case "reject_redeem":  return out_(rejectRedeem_(props, body));
      case "list_privileges": return out_(listPrivileges_(props, body));
      case "use_privilege":   return out_(usePrivilege_(props, body));
      case "undo_privilege":  return out_(undoPrivilege_(props, body));
      case "void_privilege":  return out_(voidPrivilege_(props, body));
      case "refund_privilege": return out_(refundPrivilege_(props, body));
      case "proposal_list":          return out_(proposalList_(props, body));
      case "proposal_review_plan":   return out_(proposalReviewPlan_(props, body));
      case "proposal_review_result": return out_(proposalReviewResult_(props, body));
      case "sync_pair":    return out_(syncPair_(props));
      case "quiz_exams":   return out_(quizExams_(props));
      case "seat_get":     return out_(seatGet_(props));
      case "seat_apply":   return out_(seatApply_(props, body));
      case "yearbook_list": return out_(ybList_(props));
      case "yearbook_mark": return out_(ybMark_(props, body));
      case "yearbook_polish": return out_(ybPolish_(props, body));
      // 🌌 教師專區・自學星圖（v2.27）：⚠️ 不可改成 so_ 開頭——so_ 開頭在上面驗口令之前就轉給 soRoute_
      case "orbit_class":   return out_(orbitClass_(props));
      case "orbit_student": return out_(orbitStudent_(props, body));
      // 🧭 輔導紀錄（v2.32）
      case "counsel_load":    return out_(counselLoad_(props));
      case "counsel_student": return out_(counselStudent_(props, body));
      case "counsel_save":    return out_(counselSave_(props, body));
      case "counsel_mark":    return out_(counselMark_(props, body));
      case "counsel_case":    return out_(counselCase_(props, body));
      default:             return out_({ ok: false, error: "未知的動作：" + (body.action || "(空白)") });
    }
  } catch (err) {
    return out_({ ok: false, error: "系統忙碌或設定有誤，請稍後再試（" + err.message + "）" });
  }
}

// 舊版相容：v1 首頁按鈕用 GET ?pw= 觸發同步。保留一版，前端全面改 POST 後移除本函式。
function doGet(e) {
  const props = PropertiesService.getScriptProperties();
  const pw = props.getProperty("PASSWORD");
  if (!pw) return out_({ ok: false, error: "尚未設定指令碼屬性 PASSWORD" });
  if ((e.parameter.pw || "") !== pw) return out_({ ok: false, error: "口令錯誤" });
  return out_(triggerSync_(props));
}

// ---------- 動作：Phase A ----------

/** 一句話 → 建收件匣頁（狀態=待處理、來源=教師專區） */
function submitTask_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  const dbId = props.getProperty("INBOX_DB_ID");
  if (!token || !dbId) return { ok: false, error: "尚未設定 NOTION_TOKEN / INBOX_DB_ID" };

  const text = String(body.text || "").trim();
  if (!text) return { ok: false, error: "任務內容是空的，請輸入一句話再送出" };
  if (text.length > 2000) return { ok: false, error: "任務內容太長（上限 2000 字）" };

  const properties = {
    "任務原文": { title: [{ text: { content: text } }] },
    "狀態": { select: { name: "待處理" } },
    "來源": { select: { name: "教師專區" } },
    "學年": { select: { name: schoolYear_() } },
  };
  // v2.10：附件名＝原檔名（R13 依檔名座號分照片）；舊版前端沒送檔名 → 退回「附件N」
  const names = body.attachment_names || [];
  const files = (body.attachment_urls || [])
    .map((u, i) => ({ url: String(u), name: sanitizeFilename_(String(names[i] || "")).slice(0, 100) }))
    .filter(a => /^https?:\/\//.test(a.url))
    .map((a, i) => ({ name: names.length && a.name !== "attachment" ? a.name : "附件" + (i + 1), type: "external", external: { url: a.url } }));
  if (files.length) properties["附件"] = { files: files };

  const res = notion_(token, "pages", "post", { parent: { database_id: dbId }, properties: properties });
  if (res.code !== 200) return { ok: false, error: "寫入收件匣失敗（Notion 回應 " + res.code + "）" };
  const out = { ok: true, page_url: res.data.url };
  // v2.9：課堂事件包（首行 #CM-EVENTS，與 lib/cm-events.mjs 的 FINGERPRINT 一致）→ 立刻觸發入庫
  if (text.split("\n")[0].trim().indexOf("#CM-EVENTS") === 0) out.r18_trigger = dispatch_(props, "r18-submit").ok;
  // v2.10：作品照片（與 lib/r13-works.mjs 的 isR13 一致）→ 立刻觸發 f37 入庫
  else if (files.length && /作品|佳作/.test(text)) out.r13_trigger = dispatch_(props, "r13-submit").ok;
  // v2.12：集資捐款（與 lib/r19-donations.mjs 的 isDonation 一致）→ 立刻觸發 f47 入帳
  else if (!files.length && isDonationText_(text)) out.r19_trigger = dispatch_(props, "r19-submit").ok;
  return out;
}

/** base64 檔案 → Drive 資料夾（設「知道連結者可檢視」）→ 回傳連結
 *  走 Drive REST API（drive.file 最小權限：只能存取本腳本建立的檔案；
 *  內建 DriveApp 服務不支援小權限，故不使用）。 */
function uploadFile_(props, body) {
  const filename = sanitizeFilename_(String(body.filename || "attachment"));
  const base64 = String(body.base64 || "");
  let bytes;
  try {
    bytes = Utilities.base64Decode(base64);
  } catch (err) {
    return { ok: false, error: "檔案內容解析失敗，請重新選擇檔案" };
  }
  if (!bytes.length) return { ok: false, error: "檔案是空的" };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "檔案超過 10MB 上限，請壓縮或改傳較小的檔" };

  const folderId = getUploadFolderId_(props);
  const contentType = String(body.content_type || "application/octet-stream");
  const boundary = "classosBoundary";
  const payload =
    "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
    JSON.stringify({ name: stampName_(filename), parents: [folderId] }) + "\r\n" +
    "--" + boundary + "\r\nContent-Type: " + contentType + "\r\nContent-Transfer-Encoding: base64\r\n\r\n" +
    base64 + "\r\n--" + boundary + "--";

  const res = driveApi_("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink",
    "post", payload, "multipart/related; boundary=" + boundary);
  if (res.code !== 200) return { ok: false, error: "上傳失敗（Drive 回應 " + res.code + "）" };

  // 知道連結者可檢視（讓 Notion 收件匣附件可開）
  driveApi_("https://www.googleapis.com/drive/v3/files/" + res.data.id + "/permissions",
    "post", JSON.stringify({ role: "reader", type: "anyone" }), "application/json");
  return { ok: true, file_url: res.data.webViewLink };
}

/** 取得（必要時建立）腳本自管的「班網任務附件」資料夾 ID，記在 Script Properties */
function getUploadFolderId_(props) {
  const id = props.getProperty("UPLOAD_FOLDER_ID");
  if (id) {
    const chk = driveApi_("https://www.googleapis.com/drive/v3/files/" + id + "?fields=id,trashed", "get", null, null);
    if (chk.code === 200 && !chk.data.trashed) return id; // 舊 ID（手動建或無權限）失效 → 往下重建
  }
  const res = driveApi_("https://www.googleapis.com/drive/v3/files?fields=id", "post",
    JSON.stringify({ name: "班網任務附件", mimeType: "application/vnd.google-apps.folder" }), "application/json");
  if (res.code !== 200) throw new Error("無法建立上傳資料夾（Drive 回應 " + res.code + "）");
  props.setProperty("UPLOAD_FOLDER_ID", res.data.id);
  return res.data.id;
}

function driveApi_(url, method, payload, contentType) {
  const opts = {
    method: method,
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  };
  if (payload !== null) { opts.payload = payload; opts.contentType = contentType; }
  const res = UrlFetchApp.fetch(url, opts);
  let data = {};
  try { data = JSON.parse(res.getContentText()); } catch (err) {}
  return { code: res.getResponseCode(), data: data };
}

/** 查收件匣最近 N 筆（預設 20），依建立時間新→舊 */
function listTasks_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  const dbId = props.getProperty("INBOX_DB_ID");
  if (!token || !dbId) return { ok: false, error: "尚未設定 NOTION_TOKEN / INBOX_DB_ID" };

  const limit = Math.min(Math.max(parseInt(body.limit, 10) || 20, 1), 50);
  const res = notion_(token, "databases/" + dbId + "/query", "post", {
    sorts: [{ timestamp: "created_time", direction: "descending" }],
    page_size: limit,
  });
  if (res.code !== 200) return { ok: false, error: "查詢收件匣失敗（Notion 回應 " + res.code + "）" };

  const tasks = (res.data.results || []).map(page => {
    const p = page.properties || {};
    return {
      text: ((p["任務原文"] || {}).title || []).map(t => t.plain_text).join(""),
      status: (((p["狀態"] || {}).select) || {}).name || "",
      type: (((p["任務類型"] || {}).select) || {}).name || "",
      output_url: (p["產出連結"] || {}).url || "",
      error: ((p["錯誤訊息"] || {}).rich_text || []).map(t => t.plain_text).join(""),
      page_url: page.url,
      created: page.created_time,
    };
  });
  return { ok: true, tasks: tasks };
}

/** 集資捐款句判定（v2.12）：不是「記錄」開頭，且「捐／捐款／集資」後面直接接數字。與 lib/r19-donations.mjs isDonation 同一條規則。 */
function isDonationText_(text) {
  const t = String(text || "").normalize("NFKC").trim();
  if (t.indexOf("#CM-EVENTS") === 0 || /^記[錄録]/.test(t)) return false;
  return /(?:捐款?|集資)\s*\d/.test(t);
}

/** 觸發 GitHub Actions（repository_dispatch: sync-now） */
function triggerSync_(props) {
  return dispatch_(props, "sync-now");
}

/** repository_dispatch 共用：sync-now（班網同步）／r18-submit（v2.9，課堂事件包入庫）／r19-submit（v2.12，集資捐款入帳）／r13-submit（v2.10，作品入庫） */
function dispatch_(props, eventType) {
  const token = props.getProperty("GH_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 GH_TOKEN" };

  try {
    const res = UrlFetchApp.fetch("https://api.github.com/repos/" + REPO + "/dispatches", {
      method: "post",
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
      payload: JSON.stringify({ event_type: eventType }),
      muteHttpExceptions: true,
    });
    const code = res.getResponseCode();
    return code === 204 ? { ok: true } : { ok: false, error: "GitHub 回應 " + code + "，請確認 GH_TOKEN 權限" };
  } catch (err) {
    return { ok: false, error: "連不到 GitHub（" + err.message + "）" };
  }
}

// ---------- 動作：班級商店兌換 ----------

/** 學生兌換申請：座號＋查詢碼驗證 → 以商店為準寫入「🛒 兌換申請」（不扣款，等老師核可） */
function redeemRequest_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };

  const seat = Math.floor(Number(body.seat));
  const code = String(body.code || "").trim();
  const itemId = String(body.item_id || "").trim();
  if (!(seat >= 1 && seat <= 99) || !code) return { ok: false, error: "座號或查詢碼不正確，請重新登入存摺再試" };
  if (!/^[0-9a-f-]{32,36}$/i.test(itemId)) return { ok: false, error: "商品資料有誤，請重新整理頁面再試" };

  // 1) 驗學生：名冊查座號＋在學，比對查詢碼
  const stu = findStudent_(token, seat);
  if (!stu) return { ok: false, error: "座號或查詢碼不正確，請重新登入存摺再試" };
  const stuCode = ((stu.properties["查詢碼"] || {}).rich_text || []).map(t => t.plain_text).join("").trim();
  if (!stuCode || stuCode !== code) return { ok: false, error: "座號或查詢碼不正確，請重新登入存摺再試" };

  // 2) 防洗版：同座號待處理申請達上限就先擋
  const pending = queryDS_(token, DS_REDEEM, {
    filter: { and: [
      { property: "座號", number: { equals: seat } },
      { property: "狀態", select: { equals: "待處理" } },
    ] },
    page_size: 100, // v2.6：要算「待處理合計」，不能只抓到上限筆數就停
  });
  if (pending.code !== 200) return { ok: false, error: "系統忙碌，請稍後再試（申請查詢 " + pending.code + "）" };
  const pendingRows = pending.data.results || [];
  if (pendingRows.length >= MAX_PENDING_PER_SEAT) {
    return { ok: false, error: "你已經有 " + MAX_PENDING_PER_SEAT + " 筆申請在等老師確認，先等結果再申請喔！" };
  }
  const pendingSum = pendingRows.reduce(function (n, pg) {
    return n + Math.round(Number(((pg.properties || {})["價格"] || {}).number) || 0);
  }, 0);

  // 3) 品項與價格以 Notion 商店為準（不信任前端）
  const item = notionV_(token, "pages/" + itemId, "get", null, NOTION_VERSION_DS);
  if (item.code !== 200) return { ok: false, error: "找不到這個商品，可能已下架，請重新整理頁面" };
  const ip = item.data.properties || {};
  const itemName = ((ip["品項"] || {}).title || []).map(t => t.plain_text).join("");
  const price = Math.round(Number((ip["價格"] || {}).number) || 0);
  const stock = Number((ip["庫存"] || {}).number) || 0;
  const listed = !!(ip["上架"] || {}).checkbox;
  const category = (((ip["分類"] || {}).select) || {}).name || "小物";
  if (!itemName || !listed) return { ok: false, error: "這個商品已下架，請重新整理頁面看看還有什麼" };
  if (stock <= 0) return { ok: false, error: "「" + itemName + "」已經售完囉，下次早點來！" };
  // v2.8 開放期間閘門：限期品項只在起迄之間可兌換（空白＝常態開放）。
  const windowMsg = openWindowReason_(ip, itemName);
  if (windowMsg) return { ok: false, error: windowMsg };
  // v2.7 ⑥ 層閘門（SPEC_班級經濟機制 §2）：「⑥ 全班集資・共同達成」不是個人可兌換的商品，
  // 它是全班一起募的目標，捐款走老師記一筆「消費」帳列（事由 集資-{名稱}）。
  // 班網不會為 ⑥ 層出兌換鈕，但那只是視覺；沒有這道閘，手工送一筆請求就會讓一個人被扣掉整筆目標金額。
  // ⑥ 層的「庫存」語意也不同（＝一學期可達成幾次），核可時扣庫存會把次數扣掉。
  const tier = (((ip["層級"] || {}).select) || {}).name || "";
  if (tier.indexOf("⑥") === 0 || tier.indexOf("全班集資") >= 0) {
    return { ok: false, error: "「" + itemName + "」是全班一起集資的目標，不能自己兌換——跟老師說「我要捐 N 幣」就可以了！" };
  }
  // 價格閘門：0 幣是合法設計（例：🧪 創造提案權要達 XP 門檻而非花錢），只有負數才是設定錯誤。
  // 註記寫「不可兌換」的品項是老師頒予的榮譽（榮譽牆／今日之星／命名權…），學生不能自己申請。
  const itemNote = ((ip["說明"] || {}).rich_text || []).map(t => t.plain_text).join("")
    + ((ip["備註"] || {}).rich_text || []).map(t => t.plain_text).join("");
  if (itemNote.indexOf("不可兌換") >= 0) {
    return { ok: false, error: "「" + itemName + "」是老師頒予的榮譽，不能自己兌換喔！" };
  }
  if (price < 0) return { ok: false, error: "商品價格設定有誤，請告訴老師" };

  // 3b) v2.5 資格把關：XP 門檻＋品項條件（前端反灰只是提示，這裡才算數）
  const today = today_();
  const elig = redeemEligibility_(token, stu.id, itemName, unlockOf_(ip), mondayOf_(today), today, null);
  if (elig.reason) return { ok: false, blocked: true, error: "還沒辦法兌換「" + itemName + "」：" + elig.reason };

  // 3c) v2.6 可用餘額把關：餘額要先扣掉「已送出、還沒核可」的申請，剩下的才是這次能花的錢。
  //     少了這關，學生可以連送好幾筆總額超過餘額的申請，畫面上每一項都還顯示得起
  //     （2026-09-12 抽查座號9：餘額 152 幣，待處理三筆合計 190 幣），
  //     等老師核可才發現不夠——錯誤要在孩子按下去的那一刻就說清楚，不要留到核可才爆。
  //     0 幣品項（🧪 創造提案權等）不占額度；查不到餘額一律擋（fail-closed）。
  if (price > 0) {
    const finNow = elig.fin || studentFinance_(token, stu.id);
    if (!finNow) return { ok: false, error: "系統忙碌，請稍後再試（餘額計算失敗）" };
    const avail = finNow.balance - pendingSum;
    if (price > avail) {
      return { ok: false, insufficient: true, balance: finNow.balance, pending: pendingSum, available: avail,
        error: pendingSum > 0
          ? "可以用的錢不夠：你有 " + finNow.balance + " 幣，其中 " + pendingSum + " 幣是還在等老師確認的申請，現在只能用 " + avail + " 幣；「" + itemName + "」要 " + price + " 幣，還差 " + (price - avail) + " 幣。等老師處理完前面的申請再來喔！"
          : "崑山幣還不夠：你有 " + finNow.balance + " 幣，「" + itemName + "」要 " + price + " 幣，還差 " + (price - finNow.balance) + " 幣。" };
    }
  }

  // 4) 建申請列（購買明細正本；狀態=待處理）
  const res = notionV_(token, "pages", "post", {
    parent: { type: "data_source_id", data_source_id: DS_REDEEM },
    properties: {
      "申請": { title: [{ text: { content: "座號" + seat + " 兌換 " + itemName } }] },
      "座號": { number: seat },
      "品項": { rich_text: [{ text: { content: itemName } }] },
      "價格": { number: price },
      "商店頁ID": { rich_text: [{ text: { content: itemId } }] },
      "分類": { select: { name: category } },
      "狀態": { select: { name: "待處理" } },
      "學年": { select: { name: schoolYear_() } },
    },
  }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "申請送出失敗（Notion 回應 " + res.code + "），請稍後再試" };
  return { ok: true, item: itemName, price: price };
}

/** 查兌換申請：status = "待處理"（預設）或 "all"；依申請時間新→舊 */
function listRedeems_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };

  const limit = Math.min(Math.max(parseInt(body.limit, 10) || 30, 1), 100);
  const payload = {
    sorts: [{ timestamp: "created_time", direction: "descending" }],
    page_size: limit,
  };
  if (String(body.status || "待處理") !== "all") {
    payload.filter = { property: "狀態", select: { equals: String(body.status || "待處理") } };
  }
  const res = queryDS_(token, DS_REDEEM, payload);
  if (res.code !== 200) return { ok: false, error: "查詢兌換申請失敗（Notion 回應 " + res.code + "）" };

  const today = today_();
  const stores = {}, students = {}, fins = {}; // 同一次清單內快取，避免同品項／同座號重複查
  const items = (res.data.results || []).map(page => {
    const p = page.properties || {};
    const r = {
      page_id: page.id,
      seat: (p["座號"] || {}).number || 0,
      item: ((p["品項"] || {}).rich_text || []).map(t => t.plain_text).join(""),
      price: (p["價格"] || {}).number || 0,
      status: (((p["狀態"] || {}).select) || {}).name || "",
      note: ((p["備註"] || {}).rich_text || []).map(t => t.plain_text).join(""),
      created: page.created_time,
      processed: (((p["處理時間"] || {}).date) || {}).start || "",
    };
    // v2.6：待處理的申請帶回該生餘額，教師端才看得出「這幾筆合計已超過他的錢」
    if (r.status === "待處理" && r.seat) {
      if (!(r.seat in students)) students[r.seat] = findStudent_(token, r.seat);
      if (students[r.seat]) {
        if (!fins[r.seat]) fins[r.seat] = studentFinance_(token, students[r.seat].id);
        if (fins[r.seat]) r.balance = fins[r.seat].balance;
      }
    }
    // v2.5：待處理的申請先判資格，教師專區核可鈕據此反灰（核可時伺服器仍會再驗一次）
    if (r.status === "待處理" && r.seat) {
      const storeId = ((p["商店頁ID"] || {}).rich_text || []).map(t => t.plain_text).join("").trim();
      const key = storeId || "name:" + r.item;
      if (!(key in stores)) stores[key] = storePageFor_(token, storeId, r.item);
      const unlock = stores[key] ? unlockOf_(stores[key].properties || {}) : { xp: 0, merit: 0 };
      if (unlock.xp || unlock.merit || REDEEM_RULES[r.item]) {
        if (!(r.seat in students)) students[r.seat] = findStudent_(token, r.seat);
        const stu = students[r.seat];
        if (!stu) { r.blocked = true; r.reason = "名冊查無在學的座號 " + r.seat; }
        else {
          const elig = redeemEligibility_(token, stu.id, r.item, unlock,
            mondayOf_(taipeiDate_(page.created_time)), today, fins[r.seat] || null);
          if (elig.fin) fins[r.seat] = elig.fin;
          if (elig.reason) { r.blocked = true; r.reason = elig.reason; }
        }
      }
    }
    return r;
  });

  // v2.6：同座號「待處理」價格合計。三筆各自都買得起、合計超過餘額是真實案例
  // （2026-09-12 抽查座號9：餘額 152、待處理 190），老師要一眼看得出來，不能等核可才擋。
  const sums = {};
  items.forEach(function (r) {
    if (r.status === "待處理" && r.seat) sums[r.seat] = (sums[r.seat] || 0) + (Number(r.price) || 0);
  });
  items.forEach(function (r) {
    if (r.status !== "待處理" || !r.seat) return;
    r.pending_sum = sums[r.seat] || 0;
    if (typeof r.balance === "number") r.overspend = r.pending_sum > r.balance;
  });
  return { ok: true, items: items };
}

/** 核可申請：驗餘額（可 force 略過）→ 帳本建「消費」列扣幣 → 商店庫存 −1 → 申請設已完成 */
function approveRedeem_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const pageId = String(body.page_id || "").trim();
  if (!pageId) return { ok: false, error: "缺少申請編號" };

  // 1) 讀申請列；只有「待處理」能核可（防連點重複扣款）
  const req = notionV_(token, "pages/" + pageId, "get", null, NOTION_VERSION_DS);
  if (req.code !== 200) return { ok: false, error: "找不到這筆申請（Notion 回應 " + req.code + "）" };
  const rp = req.data.properties || {};
  const status = (((rp["狀態"] || {}).select) || {}).name || "";
  if (status !== "待處理") return { ok: false, error: "這筆申請已處理過（目前狀態：" + status + "）" };
  const seat = Math.floor(Number((rp["座號"] || {}).number) || 0);
  const itemName = ((rp["品項"] || {}).rich_text || []).map(t => t.plain_text).join("");
  const price = Math.round(Number((rp["價格"] || {}).number) || 0);
  const storePageId = ((rp["商店頁ID"] || {}).rich_text || []).map(t => t.plain_text).join("").trim();
  let category = (((rp["分類"] || {}).select) || {}).name || ""; // 空白＝舊資料，稍後以商店為準補
  if (!seat || !itemName || price < 0) return { ok: false, error: "申請資料不完整，請直接到 Notion 檢查這筆申請" };

  // 2) 名冊找學生
  const stu = findStudent_(token, seat);
  if (!stu) return { ok: false, error: "名冊查無座號 " + seat + "（非在學？），請到 Notion 確認" };

  // 2b) v2.5 商店頁提前讀（門檻、使用次數、分類都在這）；舊申請沒有商店頁ID 就用品項名找
  const storePage = storePageFor_(token, storePageId, itemName);
  const sp = storePage ? (storePage.properties || {}) : null;

  // 2c) v2.5 資格再驗：XP 門檻＋品項條件。申請後 XP 不會變少，這關擋的是舊申請與手動建列；force 不能繞過
  const fin = studentFinance_(token, stu.id);
  if (!fin) return { ok: false, error: "餘額計算失敗，請稍後再試" };
  const elig = redeemEligibility_(token, stu.id, itemName, sp ? unlockOf_(sp) : { xp: 0, merit: 0 },
    mondayOf_(taipeiDate_(req.data.created_time)), today_(), fin);
  if (elig.reason) return { ok: false, blocked: true, error: "座號 " + seat + " 還不能兌換「" + itemName + "」：" + elig.reason };
  // v2.8 開放期間再驗：擋的是「申請時還開放、老師隔了很久才核可」與手動建列的申請。
  if (sp) {
    const windowMsg2 = openWindowReason_(sp, itemName);
    if (windowMsg2) return { ok: false, blocked: true, error: "座號 " + seat + " 的申請已超出開放期間：" + windowMsg2 };
  }

  // 3) 餘額檢查（帳本該生全部金額加總）；不足時回報，老師可選擇強制核可
  const balance = fin.balance;
  if (balance < price && !body.force) {
    return { ok: false, insufficient: true, balance: balance,
      error: "餘額不足：目前 " + balance + " 幣，需要 " + price + " 幣" };
  }

  // 4) 帳本建「消費」列（扣款正本）；0 幣品項（如 🧪 創造提案權）不建帳本列
  const today = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd");
  const ledger = price === 0 ? { code: 200 } : notionV_(token, "pages", "post", {
    parent: { type: "data_source_id", data_source_id: DS_BANK },
    properties: {
      "事由": { title: [{ text: { content: "兌換 " + itemName } }] },
      "學生": { relation: [{ id: stu.id }] },
      "金額": { number: -price },
      "類型": { select: { name: "消費" } },
      "日期": { date: { start: today } },
      "週次": { rich_text: [{ text: { content: weekLabel_(today) } }] }, // v2.6：空白會讓這筆落在「無週次」
      "學年": { select: { name: schoolYear_() } }, // 學年鐵則：空值會讓班網同步標紅中止
    },
  }, NOTION_VERSION_DS);
  if (ledger.code !== 200) return { ok: false, error: "帳本扣款失敗（Notion 回應 " + ledger.code + "），申請未變動" };

  // 5) 商店庫存 −1（失敗不擋流程，回報請老師手動調）；順便取「使用次數」與分類
  let stockMsg = "";
  let uses = 1; // 特權券可用次數：商店「使用次數」空白＝1
  if (sp) {
    uses = Math.max(1, Math.round(Number((sp["使用次數"] || {}).number) || 1));
    if (!category) category = (((sp["分類"] || {}).select) || {}).name || "小物";
    const stock = Number((sp["庫存"] || {}).number) || 0;
    const upd = notionV_(token, "pages/" + storePage.id, "patch", {
      properties: { "庫存": { number: Math.max(0, stock - 1) } },
    }, NOTION_VERSION_DS);
    if (upd.code !== 200) stockMsg = "（庫存未扣成功，請手動 −1）";
  } else stockMsg = storePageId ? "（找不到商店品項，庫存請手動 −1）" : "（此申請無商店頁ID，庫存請手動 −1）";
  if (!category) category = "小物";

  // 6) 申請設已完成＋處理紀錄＋發券
  //    v2.3：不分特權／小物一律發券。文具兌換券、食物兌換券也要老師實際交付，
  //    沒有「剩餘次數」就不會出現在「兌換券執行」，老師看不到也就執行不了。
  const nowIso = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd'T'HH:mm:ss+08:00");
  const newBalance = balance - price;
  const doneProps = {
    "狀態": { select: { name: "已完成" } },
    "分類": { select: { name: category } },
    "處理時間": { date: { start: nowIso } },
    "備註": { rich_text: [{ text: { content:
      (price === 0 ? "0 幣品項未扣款，餘額 " + newBalance + " 幣" : "已扣 " + price + " 幣，餘額 " + newBalance + " 幣")
      + stockMsg } }] },
    "剩餘次數": { number: uses },
    "已使用次數": { number: 0 },
  };
  notionV_(token, "pages/" + pageId, "patch", { properties: doneProps }, NOTION_VERSION_DS);
  return { ok: true, seat: seat, item: itemName, price: price, balance: newBalance, stock_msg: stockMsg,
    category: category, uses: uses };
}

/** 駁回申請：狀態=已駁回＋原因 */
function rejectRedeem_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const pageId = String(body.page_id || "").trim();
  if (!pageId) return { ok: false, error: "缺少申請編號" };
  const reason = String(body.reason || "").trim().slice(0, 200);

  const nowIso = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd'T'HH:mm:ss+08:00");
  const res = notionV_(token, "pages/" + pageId, "patch", {
    properties: {
      "狀態": { select: { name: "已駁回" } },
      "處理時間": { date: { start: nowIso } },
      "備註": { rich_text: [{ text: { content: reason || "老師駁回" } }] },
    },
  }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "駁回失敗（Notion 回應 " + res.code + "）" };
  return { ok: true };
}

// ---------- 動作：特權執行 ----------
//
// 資料模型：一列「已完成」且「分類＝特權」的兌換申請 ＝ 一張特權券。
//   剩餘次數 > 0 ＝ 學生手上還能用的券；剩餘次數 = 0 ＝ 已用完或已作廢（歷史）。
//   扣次數的正本在 Notion，教師專區按下去即時生效；學生端存摺要等下次同步班網才更新。

const PRIV_PAGE_LIMIT = 300; // 持有中清單最多撈 300 張券（分頁）

/** 讀一張特權券並驗基本狀態；回 { ok:false, error } 或 { ok:true, p, remaining, used, item, seat } */
function readPrivilege_(token, pageId) {
  const res = notionV_(token, "pages/" + pageId, "get", null, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "找不到這張特權券（Notion 回應 " + res.code + "）" };
  const p = res.data.properties || {};
  const status = (((p["狀態"] || {}).select) || {}).name || "";
  const category = (((p["分類"] || {}).select) || {}).name || "";
  if (status !== "已完成") return { ok: false, error: "這筆兌換不是已完成狀態（目前：" + (status || "空白") + "）" };
  return {
    ok: true,
    p: p,
    category: category,
    price: Math.round(Number((p["價格"] || {}).number) || 0),
    storePageId: ((p["商店頁ID"] || {}).rich_text || []).map(t => t.plain_text).join("").trim(),
    seat: Math.floor(Number((p["座號"] || {}).number) || 0),
    item: ((p["品項"] || {}).rich_text || []).map(t => t.plain_text).join(""),
    remaining: Math.round(Number((p["剩餘次數"] || {}).number) || 0),
    used: Math.round(Number((p["已使用次數"] || {}).number) || 0),
    log: ((p["使用紀錄"] || {}).rich_text || []).map(t => t.plain_text).join(""),
    lastUsed: (((p["最近使用"] || {}).date) || {}).start || "",
    got: (((p["處理時間"] || {}).date) || {}).start || res.data.created_time, // v2.5 免打掃券「下一週」起算
  };
}

/** 使用紀錄：新的一行加在最前面，整體上限 1800 字（Notion rich_text 單段 2000 字） */
function appendLog_(oldLog, line) {
  const merged = line + (oldLog ? "\n" + oldLog : "");
  return merged.length > 1800 ? merged.slice(0, 1800) : merged;
}

function today_() { return Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd"); }
function stampMD_() { return Utilities.formatDate(new Date(), "Asia/Taipei", "MM/dd"); }

/** 查特權券：view = "holding"（剩餘>0，預設）或 "history"（剩餘=0，已用完／作廢） */
function listPrivileges_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };

  const holding = String(body.view || "holding") !== "history";
  const limit = holding ? PRIV_PAGE_LIMIT : Math.min(Math.max(parseInt(body.limit, 10) || 50, 1), 100);
  // v2.3：不過濾分類——特權券與小物兌換券（文具／食物）都要讓老師執行。
  const filter = { and: [
    { property: "狀態", select: { equals: "已完成" } },
    holding ? { property: "剩餘次數", number: { greater_than: 0 } }
            : { property: "剩餘次數", number: { equals: 0 } },
  ] };
  const sorts = holding
    ? [{ property: "座號", direction: "ascending" }, { timestamp: "created_time", direction: "ascending" }]
    : [{ property: "最近使用", direction: "descending" }];

  const items = [];
  let cursor = null;
  do {
    const payload = { filter: filter, sorts: sorts, page_size: Math.min(100, limit - items.length) };
    if (cursor) payload.start_cursor = cursor;
    const res = queryDS_(token, DS_REDEEM, payload);
    if (res.code !== 200) return { ok: false, error: "查詢特權券失敗（Notion 回應 " + res.code + "）" };
    for (const page of res.data.results || []) {
      const p = page.properties || {};
      const remaining = Math.round(Number((p["剩餘次數"] || {}).number) || 0);
      const used = Math.round(Number((p["已使用次數"] || {}).number) || 0);
      items.push({
        page_id: page.id,
        seat: Math.floor(Number((p["座號"] || {}).number) || 0),
        item: ((p["品項"] || {}).rich_text || []).map(t => t.plain_text).join(""),
        category: (((p["分類"] || {}).select) || {}).name || "",
        price: Math.round(Number((p["價格"] || {}).number) || 0),
        remaining: remaining,
        used: used,
        total: remaining + used,
        got: (((p["處理時間"] || {}).date) || {}).start || page.created_time,
        last_used: (((p["最近使用"] || {}).date) || {}).start || "",
        log: ((p["使用紀錄"] || {}).rich_text || []).map(t => t.plain_text).join(""),
      });
    }
    cursor = res.data.has_more ? res.data.next_cursor : null;
  } while (cursor && items.length < limit);

  // v2.5：有使用條件的券先判能不能用，教師專區「✅ 使用一次」據此反灰（use_privilege 仍會再驗）
  if (holding && items.some(i => USE_RULES[i.item])) {
    const ctx = useContext_(token);
    for (const i of items) {
      if (!USE_RULES[i.item]) continue;
      const reason = USE_RULES[i.item](i, ctx);
      i.usable = !reason;
      if (reason) i.reason = reason;
    }
  }
  return { ok: true, items: items, today: today_() };
}

/** 使用一次：剩餘 −1、已使用 +1、追加使用紀錄；同一天已扣過需 force（防誤按重複扣） */
function usePrivilege_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const pageId = String(body.page_id || "").trim();
  if (!pageId) return { ok: false, error: "缺少特權券編號" };

  const cur = readPrivilege_(token, pageId);
  if (!cur.ok) return cur;
  if (cur.remaining <= 0) return { ok: false, error: "「" + cur.item + "」已經沒有剩餘次數了" };
  // v2.5 使用條件先於「同日重複」檢查：force 只能略過重複扣，不能略過這裡
  if (USE_RULES[cur.item]) {
    const reason = USE_RULES[cur.item](cur, useContext_(token));
    if (reason) return { ok: false, blocked: true, error: "座號 " + cur.seat + " 的「" + cur.item + "」現在不能用：" + reason };
  }
  if (cur.lastUsed === today_() && !body.force) {
    return { ok: false, duplicate: true,
      error: "座號 " + cur.seat + " 的「" + cur.item + "」今天已經扣過一次了" };
  }

  const note = String(body.note || "").trim().slice(0, 60);
  // v2.6 命名權：必須連同「命名內容」一起送才算核銷（老師 2026-09-12 指示）。
  // 這張券的行使結果就是那個名字——沒記下來，券沒了也查不到當初命名什麼；
  // 也順便讓誤觸不會吃掉券（前端會跳輸入框，空白就不送）。
  if (cur.item === NAMING_TICKET && !note) {
    return { ok: false, error: "命名權要連同「命名內容」一起送才能核銷：請輸入學生提案表二的命名候選（老師裁定後的正式名稱）" };
  }
  const res = notionV_(token, "pages/" + pageId, "patch", {
    properties: {
      "剩餘次數": { number: cur.remaining - 1 },
      "已使用次數": { number: cur.used + 1 },
      "最近使用": { date: { start: today_() } },
      "使用紀錄": { rich_text: [{ text: { content:
        appendLog_(cur.log, stampMD_() + " 使用" + (note ? "（" + note + "）" : "")) } }] },
    },
  }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "扣次數失敗（Notion 回應 " + res.code + "）" };
  return { ok: true, seat: cur.seat, item: cur.item, remaining: cur.remaining - 1, total: cur.remaining + cur.used };
}

/** 誤按還原：剩餘 +1、已使用 −1 */
function undoPrivilege_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const pageId = String(body.page_id || "").trim();
  if (!pageId) return { ok: false, error: "缺少特權券編號" };

  const cur = readPrivilege_(token, pageId);
  if (!cur.ok) return cur;
  if (cur.used <= 0) return { ok: false, error: "「" + cur.item + "」還沒有使用紀錄，不用還原" };

  const res = notionV_(token, "pages/" + pageId, "patch", {
    properties: {
      "剩餘次數": { number: cur.remaining + 1 },
      "已使用次數": { number: cur.used - 1 },
      "使用紀錄": { rich_text: [{ text: { content: appendLog_(cur.log, stampMD_() + " 撤銷一次（老師誤按）") } }] },
    },
  }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "還原失敗（Notion 回應 " + res.code + "）" };
  return { ok: true, seat: cur.seat, item: cur.item, remaining: cur.remaining + 1 };
}

/** 作廢：剩餘歸 0＋填原因（不退幣；學期末清券或條件未達成時用） */
function voidPrivilege_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const pageId = String(body.page_id || "").trim();
  if (!pageId) return { ok: false, error: "缺少特權券編號" };
  const reason = String(body.reason || "").trim().slice(0, 100) || "老師作廢";

  const cur = readPrivilege_(token, pageId);
  if (!cur.ok) return cur;
  if (cur.remaining <= 0) return { ok: false, error: "「" + cur.item + "」已經沒有剩餘次數，不需作廢" };

  const res = notionV_(token, "pages/" + pageId, "patch", {
    properties: {
      "剩餘次數": { number: 0 },
      "最近使用": { date: { start: today_() } },
      "使用紀錄": { rich_text: [{ text: { content:
        appendLog_(cur.log, stampMD_() + " 作廢 " + cur.remaining + " 次：" + reason) } }] },
    },
  }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "作廢失敗（Notion 回應 " + res.code + "）" };
  return { ok: true, seat: cur.seat, item: cur.item, voided: cur.remaining };
}

/** 退費（v2.3）：券作廢＋帳本回補正數＋商店庫存 +1＋狀態改「已退款」。
 *  用於「賣錯了／執行不了／學生反悔」——與「作廢」的差別就是這一筆會把幣還回去。
 *  防重複：只有狀態＝已完成的列能退，退完狀態改「已退款」，再按就會被擋下。
 *  ⚠️ Notion「🛒 兌換申請」的「狀態」欄必須先有「已退款」選項，否則會退款失敗（幣不會亂跑，
 *     因為狀態改不成時已寫的帳本列會由本函式自述於回傳訊息，請照訊息處理）。
 */
function refundPrivilege_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const pageId = String(body.page_id || "").trim();
  if (!pageId) return { ok: false, error: "缺少兌換券編號" };
  const reason = String(body.reason || "").trim().slice(0, 100) || "老師退費";

  const cur = readPrivilege_(token, pageId);
  if (!cur.ok) return cur; // 已退款的列狀態不是「已完成」，會在這裡被擋下
  if (!cur.seat) return { ok: false, error: "這筆兌換沒有座號，請到 Notion 檢查" };

  // 1) 帳本回補（0 幣品項不建列）
  let ledgerMsg = "";
  if (cur.price > 0) {
    const stu = findStudent_(token, cur.seat);
    if (!stu) return { ok: false, error: "名冊查無座號 " + cur.seat + "（非在學？），退費中止，帳目未變動" };
    const ledger = notionV_(token, "pages", "post", {
      parent: { type: "data_source_id", data_source_id: DS_BANK },
      properties: {
        "事由": { title: [{ text: { content: "退費 " + cur.item + "（" + reason + "）" } }] },
        "學生": { relation: [{ id: stu.id }] },
        "金額": { number: cur.price },
        "類型": { select: { name: "調整" } },
        "日期": { date: { start: today_() } },
        "週次": { rich_text: [{ text: { content: weekLabel_(today_()) } }] }, // v2.6
        "學年": { select: { name: schoolYear_() } }, // 學年鐵則：空值會讓班網同步標紅中止
      },
    }, NOTION_VERSION_DS);
    if (ledger.code !== 200) {
      return { ok: false, error: "退幣失敗（Notion 回應 " + ledger.code + "），兌換券未變動，請重試" };
    }
  } else ledgerMsg = "（0 幣品項，沒有幣可退）";

  // 2) 商店庫存 +1（失敗不擋流程）
  let stockMsg = "";
  if (cur.storePageId) {
    const store = notionV_(token, "pages/" + cur.storePageId, "get", null, NOTION_VERSION_DS);
    if (store.code === 200) {
      const stock = Number(((store.data.properties || {})["庫存"] || {}).number) || 0;
      const upd = notionV_(token, "pages/" + cur.storePageId, "patch", {
        properties: { "庫存": { number: stock + 1 } },
      }, NOTION_VERSION_DS);
      if (upd.code !== 200) stockMsg = "（庫存未加回，請手動 +1）";
    } else stockMsg = "（找不到商店品項，庫存請手動 +1）";
  } else stockMsg = "（此申請無商店頁ID，庫存請手動 +1）";

  // 3) 券收回＋狀態改已退款（幣已經退了，這步失敗要明講，不能靜默）
  const res = notionV_(token, "pages/" + pageId, "patch", {
    properties: {
      "狀態": { select: { name: "已退款" } },
      "剩餘次數": { number: 0 },
      "最近使用": { date: { start: today_() } },
      "使用紀錄": { rich_text: [{ text: { content:
        appendLog_(cur.log, stampMD_() + " 退費 " + cur.price + " 幣（" + reason + "）") } }] },
      "備註": { rich_text: [{ text: { content: "已退 " + cur.price + " 幣：" + reason } }] },
    },
  }, NOTION_VERSION_DS);
  if (res.code !== 200) {
    return { ok: false, error: "幣已經退給座號 " + cur.seat + "（" + cur.price + " 幣），"
      + "但兌換券狀態沒改成功（Notion 回應 " + res.code + "）。"
      + "請到 Notion「🛒 兌換申請」把這一列狀態改成「已退款」、剩餘次數改 0，"
      + "否則券還在學生手上。（若下拉沒有「已退款」選項，請先新增這個選項）" };
  }
  return { ok: true, seat: cur.seat, item: cur.item, refunded: cur.price,
    msg: ledgerMsg + stockMsg };
}

// ---------- 動作：🧪 創造提案（v2.4）----------
//
// 資料模型：一列「🧪 創造提案」＝一件提案；一張「創造提案權」兌換券（🛒 兌換申請 已完成列）＝一件提案，
//   兩者以「兌換申請」relation 綁定——沒被任何提案綁走的券才算「還能用」。
// 存取方案 A（老師 2026-09-10 選定）：沿用同一個 Notion integration，只多分享這一個 DB。
//   補償護欄：學生動作只能讀寫「學生＝本人」且確實位在本 DB 的列、只能寫白名單欄位；
//   狀態、老師意見、XP 勾選一律由伺服器依流程推進，學生送什麼都不會被寫進去。
// 防重複發放（U44）：「計畫XP已發／成果XP已發／命名權已頒」三個勾選＋狀態必須在審核中，
//   先改狀態與勾選、再寫帳本；帳本失敗就把狀態與勾選改回去，老師可以重按。

const DS_PROPOSAL = "35cb027e-1465-47a2-ad91-e66fb5e83c7a"; // 🧪 創造提案
const PROPOSAL_TICKET = "創造提案權"; // 🛒 兌換申請「品項」字串（與 🏪 商店品項名一致）
const NAMING_TICKET = "命名權";
const PROPOSAL_XP_PLAN = 10;   // 計畫通過：帳本「獎勵金」+10（＝貢獻 XP +10，也是 +10 幣）
const PROPOSAL_XP_RESULT = 20; // 成果通過：+20，並頒命名權
const PROPOSAL_TEXT_MAX = 800; // Notion rich_text 單段 2000 字元硬限，留足餘裕
const PROPOSAL_READS_PER_MIN = 30;  // 每座號每分鐘查詢上限（也拖慢猜查詢碼）
const PROPOSAL_WRITES_PER_MIN = 8;  // 每座號每分鐘暫存／送出上限

const PROPOSAL_TYPES = ["新常規", "修改常規", "新班規", "修改班規", "新商店品項", "修改商店品項"];
const PROPOSAL_RECORD = ["次數表", "照片（不拍臉）", "訪問同學", "其他"];
const PROPOSAL_GUARDS = ["沒有違反校規", "不用花錢不用買東西", "不會增加同學的負擔", "不是花幣就不用負責", "沒有其他進行中的提案"];
const PROPOSAL_ACHIEVE = ["達到", "部分達到", "沒達到"];
const PROPOSAL_TEXT_PLAN = ["問題", "點子", "好處", "困難與解決", "成功標準", "需要協助"];
const PROPOSAL_TEXT_RESULT = ["實際做法", "試行前", "試行後", "同學回饋", "反思", "命名候選"];
const PROPOSAL_ACTIVE = ["草稿", "計畫審核中", "計畫需修改", "試行中", "成果審核中", "延長試行"];
const PLAN_EDITABLE = ["草稿", "計畫需修改"];
const RESULT_EDITABLE = ["試行中", "延長試行"];
const PLAN_REQUIRED = ["提案名稱", "類型", "問題", "點子", "好處", "困難與解決", "成功標準", "試行起", "試行迄"];
const RESULT_REQUIRED = ["實際做法", "試行前", "試行後", "同學回饋", "反思", "達成"];

// 白名單：學生能寫的欄位與型別（plan＝表一、result＝表二；不在這裡的一律忽略）
const PROPOSAL_SPEC = {
  plan: { "提案名稱": ["title"], "類型": ["select", PROPOSAL_TYPES], "試行起": ["date"], "試行迄": ["date"],
          "記錄方式": ["multi", PROPOSAL_RECORD], "護欄自檢": ["multi", PROPOSAL_GUARDS] },
  result: { "達成": ["select", PROPOSAL_ACHIEVE] },
};
PROPOSAL_TEXT_PLAN.forEach(k => { PROPOSAL_SPEC.plan[k] = ["text"]; });
PROPOSAL_TEXT_RESULT.forEach(k => { PROPOSAL_SPEC.result[k] = ["text"]; });

/** 學生：查自己的提案與資格 */
function proposalGet_(props, body) {
  if (overLimit_("pr:" + Math.floor(Number(body.seat)), PROPOSAL_READS_PER_MIN)) {
    return { ok: false, error: "操作太頻繁了，請等一分鐘再試" };
  }
  const who = proposalStudent_(props, body);
  if (who.error) return { ok: false, error: who.error };
  const list = studentProposals_(who.token, who.stu.id);
  if (!list.ok) return list;
  const tickets = proposalTickets_(who.token, who.seat);
  if (!tickets.ok) return tickets;
  const active = list.items.filter(x => PROPOSAL_ACTIVE.indexOf(x.status) >= 0);
  const free = freeTicket_(tickets.items, list.items);
  return { ok: true, seat: who.seat, proposals: list.items.map(studentView_),
    has_ticket: !!free, can_start: !active.length && !!free, today: today_() };
}

/** 學生：暫存（submit=false）或送出（submit=true）。送出＝先暫存、再以伺服器端讀回的內容驗必填 */
function proposalWrite_(props, body, submit) {
  if (overLimit_("pw:" + Math.floor(Number(body.seat)), PROPOSAL_WRITES_PER_MIN)) {
    return { ok: false, error: "按得太頻繁了，請等一分鐘再按" };
  }
  const who = proposalStudent_(props, body);
  if (who.error) return { ok: false, error: who.error };
  const token = who.token;
  const part = body.part === "result" ? "result" : "plan";
  const fields = (body.fields && typeof body.fields === "object") ? body.fields : {};
  if (part === "result" && nameLeak_(String(fields["命名候選"] || ""), who.name)) {
    return { ok: false, error: "命名不能放自己的姓名或座號，換一個大家看得懂的名字吧！" };
  }
  const writeProps = proposalProps_(part, fields);
  const pid = String(body.proposal_id || "").trim();
  let page;

  if (!pid) {
    // 新提案：只能從表一開始；一人同時一件；要有一張沒被綁走的提案權
    if (part !== "plan") return { ok: false, error: "要先寫計畫書（表一）喔" };
    const list = studentProposals_(token, who.stu.id);
    if (!list.ok) return list;
    if (list.items.some(x => PROPOSAL_ACTIVE.indexOf(x.status) >= 0)) {
      return { ok: false, error: "你已經有一件提案在進行中，一次只能做一件喔！請重新整理頁面" };
    }
    const tickets = proposalTickets_(token, who.seat);
    if (!tickets.ok) return tickets;
    const free = freeTicket_(tickets.items, list.items);
    if (!free) return { ok: false, error: "你目前沒有可以用的 🧪 創造提案權。先到小小銀行兌換，老師核可後再來寫。" };
    writeProps["狀態"] = { select: { name: "草稿" } };
    writeProps["學生"] = { relation: [{ id: who.stu.id }] };
    writeProps["座號"] = { number: who.seat };
    writeProps["兌換申請"] = { relation: [{ id: free.id }] };
    writeProps["學年"] = { select: { name: schoolYear_() } }; // 學年鐵則
    const res = notionV_(token, "pages", "post", {
      parent: { type: "data_source_id", data_source_id: DS_PROPOSAL }, properties: writeProps,
    }, NOTION_VERSION_DS);
    if (res.code !== 200) return { ok: false, error: "暫存失敗（Notion 回應 " + res.code + "），請稍後再試" };
    page = res.data;
    markTicketUsed_(token, free); // 券移出「持有中」；失敗不擋——綁定關係才是正本
  } else {
    const cur = readProposalPage_(token, pid);
    if (!cur.ok || !sameId_(cur.view.student_id, who.stu.id)) {
      return { ok: false, error: "找不到這件提案，請重新整理頁面" };
    }
    const editable = part === "plan" ? PLAN_EDITABLE : RESULT_EDITABLE;
    if (editable.indexOf(cur.view.status) < 0) {
      return { ok: false, locked: true, status: cur.view.status,
        error: "這件提案目前是「" + cur.view.status + "」，" + (part === "plan" ? "計畫書" : "成果回報") + "現在不能修改。請重新整理頁面看最新狀態。" };
    }
    if (Object.keys(writeProps).length) {
      const res = notionV_(token, "pages/" + pid, "patch", { properties: writeProps }, NOTION_VERSION_DS);
      if (res.code !== 200) return { ok: false, error: "暫存失敗（Notion 回應 " + res.code + "），請稍後再試" };
      page = res.data;
    } else page = cur.page;
  }

  let view = proposalView_(page);
  if (!submit) return { ok: true, proposal: studentView_(view), saved_at: nowIso_() };

  const miss = proposalMissing_(part, view);
  if (miss.length) {
    return { ok: false, missing: miss, proposal: studentView_(view), saved_at: nowIso_(),
      error: "還有這些沒完成（內容已先幫你暫存）：" + miss.join("、") };
  }
  const next = part === "plan" ? "計畫審核中" : "成果審核中";
  const res = notionV_(token, "pages/" + view.id, "patch", { properties: {
    "狀態": { select: { name: next } },
    "最後送出": { date: { start: nowIso_() } },
  } }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "送出失敗（Notion 回應 " + res.code + "），內容已暫存，請稍後再按送出" };
  view = proposalView_(res.data);
  return { ok: true, submitted: true, proposal: studentView_(view), saved_at: nowIso_() };
}

/** 教師：列出本學年所有提案（前端再把審核中的排前面） */
function proposalList_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const items = [];
  let cursor = null;
  do {
    const payload = {
      filter: { property: "學年", select: { equals: schoolYear_() } },
      sorts: [{ timestamp: "created_time", direction: "descending" }],
      page_size: 100,
    };
    if (cursor) payload.start_cursor = cursor;
    const res = queryDS_(token, DS_PROPOSAL, payload);
    if (res.code !== 200) {
      return { ok: false, error: "查詢創造提案失敗（Notion 回應 " + res.code + "）"
        + (res.code === 404 ? "：請到 Notion「🧪 創造提案」→「…」→「連結」加入代理用的 integration" : "") };
    }
    (res.data.results || []).forEach(page => items.push(proposalView_(page)));
    cursor = res.data.has_more ? res.data.next_cursor : null;
  } while (cursor && items.length < 300);
  return { ok: true, items: items, xp_plan: PROPOSAL_XP_PLAN, xp_result: PROPOSAL_XP_RESULT };
}

/** 教師：審核表一。通過→試行中＋帳本獎勵金 +10（恰一次） */
function proposalReviewPlan_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const MAP = { "通過": "試行中", "修改": "計畫需修改", "不通過": "計畫不通過" };
  const decision = String(body.decision || "");
  const comment = String(body.comment || "").trim().slice(0, PROPOSAL_TEXT_MAX);
  if (!MAP[decision]) return { ok: false, error: "審核結果只能是 通過／修改／不通過" };
  if (decision !== "通過" && !comment) return { ok: false, error: "「" + decision + "」要寫理由，學生才知道怎麼改" };

  const cur = readProposalPage_(token, String(body.page_id || "").trim());
  if (!cur.ok) return cur;
  const v = cur.view;
  if (v.status !== "計畫審核中") {
    return { ok: false, error: "這件提案目前是「" + v.status + "」，不在計畫審核階段（可能已經審過，請重新整理）" };
  }
  const pay = decision === "通過" && !v.xp_plan;
  const upd = { "狀態": { select: { name: MAP[decision] } }, "計畫審核意見": rt_(comment), "計畫審核日": { date: { start: today_() } } };
  if (pay) upd["計畫XP已發"] = { checkbox: true };
  const res = notionV_(token, "pages/" + v.id, "patch", { properties: upd }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "審核失敗（Notion 回應 " + res.code + "），沒有任何變動" };

  if (pay) {
    const led = proposalReward_(token, v, PROPOSAL_XP_PLAN, "創造提案計畫通過：" + (v.plan["提案名稱"] || "未命名"));
    if (!led.ok) {
      notionV_(token, "pages/" + v.id, "patch", { properties: {
        "狀態": { select: { name: "計畫審核中" } }, "計畫XP已發": { checkbox: false } } }, NOTION_VERSION_DS);
      return { ok: false, error: "帳本沒寫成功（" + led.error + "），已把提案改回「計畫審核中」，請稍後再按一次通過" };
    }
  }
  return { ok: true, seat: v.seat, status: MAP[decision], xp: pay ? PROPOSAL_XP_PLAN : 0,
    note: decision === "通過" && !pay ? "（這件提案之前已發過計畫 XP，這次不重複發）" : "" };
}

/** 教師：裁決表二。通過→成果通過＋帳本 +20＋頒命名權券（各恰一次）；延長→可再改表二重送 */
function proposalReviewResult_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const MAP = { "通過": "成果通過", "延長": "延長試行", "未通過": "成果未通過" };
  const decision = String(body.decision || "");
  const comment = String(body.comment || "").trim().slice(0, PROPOSAL_TEXT_MAX);
  if (!MAP[decision]) return { ok: false, error: "裁決結果只能是 通過／延長／未通過" };
  if (decision !== "通過" && !comment) return { ok: false, error: "「" + decision + "」要寫理由或回饋，學生才知道下一步" };

  const cur = readProposalPage_(token, String(body.page_id || "").trim());
  if (!cur.ok) return cur;
  const v = cur.view;
  if (v.status !== "成果審核中") {
    return { ok: false, error: "這件提案目前是「" + v.status + "」，不在成果審核階段（可能已經裁決過，請重新整理）" };
  }
  const pay = decision === "通過" && !v.xp_result;
  const award = decision === "通過" && !v.naming;
  const upd = { "狀態": { select: { name: MAP[decision] } }, "成果裁決意見": rt_(comment), "成果裁決日": { date: { start: today_() } } };
  if (pay) upd["成果XP已發"] = { checkbox: true };
  if (award) upd["命名權已頒"] = { checkbox: true };
  const res = notionV_(token, "pages/" + v.id, "patch", { properties: upd }, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "裁決失敗（Notion 回應 " + res.code + "），沒有任何變動" };

  const name = v.plan["提案名稱"] || "未命名";
  if (pay) {
    const led = proposalReward_(token, v, PROPOSAL_XP_RESULT, "創造提案成果通過：" + name);
    if (!led.ok) {
      const back = { "狀態": { select: { name: "成果審核中" } }, "成果XP已發": { checkbox: false } };
      if (award) back["命名權已頒"] = { checkbox: false };
      notionV_(token, "pages/" + v.id, "patch", { properties: back }, NOTION_VERSION_DS);
      return { ok: false, error: "帳本沒寫成功（" + led.error + "），已把提案改回「成果審核中」，請稍後再按一次通過" };
    }
  }
  let warn = "";
  if (award) {
    const nowIso = nowIso_();
    const ticket = notionV_(token, "pages", "post", {
      parent: { type: "data_source_id", data_source_id: DS_REDEEM },
      properties: {
        "申請": { title: [{ text: { content: "座號" + v.seat + " 獲頒 " + NAMING_TICKET } }] },
        "座號": { number: v.seat },
        "品項": rt_(NAMING_TICKET),
        "價格": { number: 0 },
        "分類": { select: { name: "特權" } },
        "狀態": { select: { name: "已完成" } },
        "處理時間": { date: { start: nowIso } },
        "剩餘次數": { number: 1 },
        "已使用次數": { number: 0 },
        "備註": rt_("創造提案成果通過頒予：" + name),
        "學年": { select: { name: schoolYear_() } },
      },
    }, NOTION_VERSION_DS);
    if (ticket.code !== 200) {
      notionV_(token, "pages/" + v.id, "patch", { properties: { "命名權已頒": { checkbox: false } } }, NOTION_VERSION_DS);
      warn = "⚠️ " + (pay ? "XP 已發，" : "") + "但命名權券沒建成功（Notion 回應 " + ticket.code + "），"
        + "請到 Notion「🛒 兌換申請」手動新增一列：座號 " + v.seat + "、品項「命名權」、價格 0、狀態已完成、剩餘次數 1、學年必填。";
    }
  }
  return { ok: true, seat: v.seat, status: MAP[decision], xp: pay ? PROPOSAL_XP_RESULT : 0,
    naming: award && !warn, warn: warn,
    note: decision === "通過" && !pay ? "（這件提案之前已發過成果 XP，這次不重複發）" : "" };
}

// ---- 創造提案：工具 ----

/** 座號＋查詢碼驗證；回 { token, seat, stu, name } 或 { error } */
function proposalStudent_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { error: "尚未設定 NOTION_TOKEN" };
  const bad = { error: "座號或查詢碼不正確，請再試一次" };
  const seat = Math.floor(Number(body.seat));
  const code = String(body.code || "").trim();
  if (!(seat >= 1 && seat <= 99) || !code) return bad;
  const stu = findStudent_(token, seat);
  if (!stu) return bad;
  const sp = stu.properties || {};
  const stuCode = ((sp["查詢碼"] || {}).rich_text || []).map(t => t.plain_text).join("").trim();
  if (!stuCode || stuCode !== code) return bad;
  return { token: token, seat: seat, stu: stu, name: ((sp["姓名"] || {}).title || []).map(t => t.plain_text).join("").trim() };
}

/** 讀一件提案並確認它真的在「🧪 創造提案」DB（防止拿別的 DB 的頁 ID 來改） */
function readProposalPage_(token, pageId) {
  if (!/^[0-9a-f-]{32,36}$/i.test(pageId)) return { ok: false, error: "提案編號有誤，請重新整理頁面" };
  const res = notionV_(token, "pages/" + pageId, "get", null, NOTION_VERSION_DS);
  if (res.code !== 200) return { ok: false, error: "找不到這件提案（Notion 回應 " + res.code + "）" };
  const parent = res.data.parent || {};
  if (!sameId_(parent.data_source_id || "", DS_PROPOSAL) || res.data.in_trash || res.data.archived) {
    return { ok: false, error: "找不到這件提案，請重新整理頁面" };
  }
  return { ok: true, page: res.data, view: proposalView_(res.data) };
}

function studentProposals_(token, stuId) {
  const res = queryDS_(token, DS_PROPOSAL, {
    filter: { property: "學生", relation: { contains: stuId } },
    sorts: [{ timestamp: "created_time", direction: "ascending" }],
    page_size: 100,
  });
  if (res.code !== 200) return { ok: false, error: "系統忙碌，請稍後再試（提案查詢 " + res.code + "）" };
  return { ok: true, items: (res.data.results || []).map(proposalView_) };
}

/** 該座號已核可的「創造提案權」券 */
function proposalTickets_(token, seat) {
  const res = queryDS_(token, DS_REDEEM, {
    filter: { and: [
      { property: "座號", number: { equals: seat } },
      { property: "狀態", select: { equals: "已完成" } },
      { property: "品項", rich_text: { equals: PROPOSAL_TICKET } },
    ] },
    page_size: 100,
  });
  if (res.code !== 200) return { ok: false, error: "系統忙碌，請稍後再試（提案權查詢 " + res.code + "）" };
  return { ok: true, items: (res.data.results || []).map(page => {
    const p = page.properties || {};
    return {
      id: page.id,
      remaining: Math.round(Number((p["剩餘次數"] || {}).number) || 0),
      used: Math.round(Number((p["已使用次數"] || {}).number) || 0),
      log: ((p["使用紀錄"] || {}).rich_text || []).map(t => t.plain_text).join(""),
    };
  }) };
}

/** 還沒被任何提案綁走、也沒被作廢（剩餘與已使用都是 0＝作廢）的券 */
function freeTicket_(tickets, proposals) {
  const bound = proposals.map(x => normId_(x.ticket_id)).filter(Boolean);
  return tickets.find(t => bound.indexOf(normId_(t.id)) < 0 && (t.remaining > 0 || t.used > 0)) || null;
}

function markTicketUsed_(token, t) {
  if (t.remaining <= 0) return;
  notionV_(token, "pages/" + t.id, "patch", { properties: {
    "剩餘次數": { number: t.remaining - 1 },
    "已使用次數": { number: t.used + 1 },
    "最近使用": { date: { start: today_() } },
    "使用紀錄": rt_(appendLog_(t.log, stampMD_() + " 開始填寫線上創造提案")),
  } }, NOTION_VERSION_DS);
}

function proposalReward_(token, v, amount, reason) {
  let stuId = v.student_id;
  if (!stuId) {
    const stu = findStudent_(token, v.seat);
    if (!stu) return { ok: false, error: "名冊查無座號 " + v.seat };
    stuId = stu.id;
  }
  const res = notionV_(token, "pages", "post", {
    parent: { type: "data_source_id", data_source_id: DS_BANK },
    properties: {
      "事由": { title: [{ text: { content: reason.slice(0, 120) } }] },
      "學生": { relation: [{ id: stuId }] },
      "金額": { number: amount },
      "類型": { select: { name: "獎勵金" } }, // 獎勵金＝貢獻 XP（sync-notion.mjs XP_MERIT_TYPES）
      "日期": { date: { start: today_() } },
      "週次": { rich_text: [{ text: { content: weekLabel_(today_()) } }] }, // v2.6
      "學年": { select: { name: schoolYear_() } },
    },
  }, NOTION_VERSION_DS);
  return res.code === 200 ? { ok: true } : { ok: false, error: "Notion 回應 " + res.code };
}

function proposalView_(page) {
  const p = page.properties || {};
  const txt = k => ((p[k] || {}).rich_text || []).map(t => t.plain_text).join("");
  const sel = k => (((p[k] || {}).select) || {}).name || "";
  const multi = k => ((p[k] || {}).multi_select || []).map(o => o.name);
  const date = k => ((((p[k] || {}).date) || {}).start || "").slice(0, 10);
  const rel = k => ((((p[k] || {}).relation || [])[0]) || {}).id || "";
  const out = {
    id: page.id,
    seat: Math.floor(Number((p["座號"] || {}).number) || 0),
    student_id: rel("學生"),
    ticket_id: rel("兌換申請"),
    status: sel("狀態") || "草稿",
    created: page.created_time || "",
    edited: page.last_edited_time || "",
    submitted: ((((p["最後送出"] || {}).date) || {}).start) || "",
    plan: {
      "提案名稱": ((p["提案名稱"] || {}).title || []).map(t => t.plain_text).join(""),
      "類型": sel("類型"), "試行起": date("試行起"), "試行迄": date("試行迄"),
      "記錄方式": multi("記錄方式"), "護欄自檢": multi("護欄自檢"),
    },
    result: { "達成": sel("達成") },
    plan_comment: txt("計畫審核意見"), plan_reviewed: date("計畫審核日"),
    result_comment: txt("成果裁決意見"), result_reviewed: date("成果裁決日"),
    xp_plan: !!(p["計畫XP已發"] || {}).checkbox,
    xp_result: !!(p["成果XP已發"] || {}).checkbox,
    naming: !!(p["命名權已頒"] || {}).checkbox,
  };
  PROPOSAL_TEXT_PLAN.forEach(k => { out.plan[k] = txt(k); });
  PROPOSAL_TEXT_RESULT.forEach(k => { out.result[k] = txt(k); });
  return out;
}

/** 回給學生的版本：拿掉內部關聯 ID */
function studentView_(v) {
  const o = JSON.parse(JSON.stringify(v));
  delete o.student_id; delete o.ticket_id;
  return o;
}

/** 前端欄位 → Notion properties（只收白名單、型別與選項不符就清空、文字截斷） */
function proposalProps_(part, fields) {
  const spec = PROPOSAL_SPEC[part];
  const out = {};
  Object.keys(spec).forEach(k => {
    if (!Object.prototype.hasOwnProperty.call(fields, k)) return;
    const kind = spec[k][0], opts = spec[k][1], v = fields[k];
    if (kind === "text") out[k] = rt_(String(v == null ? "" : v).trim().slice(0, PROPOSAL_TEXT_MAX));
    else if (kind === "title") {
      const s = String(v == null ? "" : v).trim().slice(0, 60);
      out[k] = { title: s ? [{ text: { content: s } }] : [] };
    } else if (kind === "select") {
      const s = String(v == null ? "" : v);
      out[k] = { select: opts.indexOf(s) >= 0 ? { name: s } : null };
    } else if (kind === "multi") {
      const arr = (Array.isArray(v) ? v : []).map(String).filter((x, i, a) => opts.indexOf(x) >= 0 && a.indexOf(x) === i);
      out[k] = { multi_select: arr.map(n => ({ name: n })) };
    } else if (kind === "date") {
      const s = String(v == null ? "" : v);
      out[k] = { date: /^\d{4}-\d{2}-\d{2}$/.test(s) ? { start: s } : null };
    }
  });
  return out;
}

/** 送出前的必填檢查（以伺服器讀回的內容為準，不信任前端） */
function proposalMissing_(part, v) {
  const miss = [];
  if (part === "plan") {
    const pl = v.plan;
    PLAN_REQUIRED.forEach(k => { if (!String(pl[k] || "").trim()) miss.push(k); });
    if (!pl["記錄方式"].length) miss.push("記錄方式");
    if (pl["試行起"] && pl["試行迄"] && pl["試行迄"] < pl["試行起"]) miss.push("試行迄（不能早於試行起）");
    const lack = PROPOSAL_GUARDS.filter(g => pl["護欄自檢"].indexOf(g) < 0);
    if (lack.length) miss.push("護欄自我檢查（還差 " + lack.length + " 項）");
  } else {
    RESULT_REQUIRED.forEach(k => { if (!String(v.result[k] || "").trim()) miss.push(k); });
  }
  return miss;
}

/** 命名不能帶自己的姓名（全名或名字）或「N號」 */
function nameLeak_(text, fullName) {
  if (!text) return false;
  if (/\d+\s*號/.test(text)) return true;
  if (fullName && text.indexOf(fullName) >= 0) return true;
  if (fullName && fullName.length >= 3 && text.indexOf(fullName.slice(1)) >= 0) return true;
  return false;
}

/** 每座號每分鐘次數上限（CacheService，不需額外授權） */
function overLimit_(key, max) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 60);
  return n > max;
}

function rt_(s) { return { rich_text: s ? [{ text: { content: String(s) } }] : [] }; }
function normId_(id) { return String(id || "").replace(/-/g, "").toLowerCase(); }
function sameId_(a, b) { return !!a && normId_(a) === normId_(b); }
function nowIso_() { return Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd'T'HH:mm:ss+08:00"); }

// 名冊：座號＋在學 → 學生頁（含 properties）；查無回 null
function findStudent_(token, seat) {
  const res = queryDS_(token, DS_ROSTER, {
    filter: { and: [
      { property: "座號", number: { equals: seat } },
      { property: "在學", checkbox: { equals: true } },
    ] },
    page_size: 1,
  });
  if (res.code !== 200) return null;
  return (res.data.results || [])[0] || null;
}

// 帳本該生財務：餘額（全部金額加總）＋XP（含分頁）；失敗回 null
// XP 算法與 sync-notion.mjs bankFinanceBySeat 一致：總 XP＝「薪水」＋「獎勵金」正數；貢獻 XP＝「獎勵金」正數。
const XP_DUTY_TYPES = ["薪水"];
const XP_MERIT_TYPES = ["獎勵金"];
function studentFinance_(token, studentPageId) {
  const fin = { balance: 0, xp: 0, xpMerit: 0 };
  let cursor = null;
  do {
    const payload = {
      filter: { property: "學生", relation: { contains: studentPageId } },
      page_size: 100,
    };
    if (cursor) payload.start_cursor = cursor;
    const res = queryDS_(token, DS_BANK, payload);
    if (res.code !== 200) return null;
    for (const page of res.data.results || []) {
      const p = page.properties || {};
      const amt = Math.round(Number((p["金額"] || {}).number) || 0);
      const type = (((p["類型"] || {}).select) || {}).name || "";
      fin.balance += amt;
      if (amt > 0 && XP_DUTY_TYPES.indexOf(type) >= 0) fin.xp += amt;
      if (amt > 0 && XP_MERIT_TYPES.indexOf(type) >= 0) { fin.xp += amt; fin.xpMerit += amt; }
    }
    cursor = res.data.has_more ? res.data.next_cursor : null;
  } while (cursor);
  return fin;
}

// ═══ v2.5 兌換條件自動把關（SPEC_兌換條件自動把關.md）══════════════════════
// 原則：條件全在這裡判，前端反灰只是提示；判不出來（Notion 查詢失敗）一律當作「不通過」並說明原因。
const DS_LOG = "eb529fa1-59e5-45ef-bfb4-79fc30de79e4";    // 📝 班經與學習紀錄庫
const DS_DUTIES = "ccd4b894-5455-49f9-97e7-d56b42b51713"; // 🧹 班級工作分配
const FREE_CLEAN_TICKET = "免打掃一次券";

// 日期工具：一律用 yyyy-MM-dd 字串（台北日期）運算，以 UTC 午夜承載，避免時區漂移
function addDays_(ymd, n) {
  const d = new Date(ymd + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function mondayOf_(ymd) { return addDays_(ymd, -((new Date(ymd + "T00:00:00Z").getUTCDay() + 6) % 7)); }
function taipeiDate_(iso) {
  if (!iso) return "";
  return iso.length === 10 ? iso : Utilities.formatDate(new Date(iso), "Asia/Taipei", "yyyy-MM-dd");
}
function md_(ymd) { return ymd.slice(5).replace("-", "/"); }

// 商店頁：優先用申請列的商店頁ID，沒有（舊申請／手動建列）就用品項名找；找不到回 null
function storePageFor_(token, storePageId, itemName) {
  if (storePageId) {
    const r = notionV_(token, "pages/" + storePageId, "get", null, NOTION_VERSION_DS);
    if (r.code === 200) return r.data;
  }
  if (!itemName) return null;
  const q = queryDS_(token, DS_STORE, { filter: { property: "品項", title: { equals: itemName } }, page_size: 1 });
  return q.code === 200 ? ((q.data.results || [])[0] || null) : null;
}

// 機讀門檻：🏪 商店「解鎖總XP」「解鎖貢獻XP」（空白＝沒有門檻）
/** v2.8 開放期間：🏪 商店「開放期間」日期範圍（起／迄可只填一邊）。
 *  空白＝常態開放（既有品項行為不變）；迄日當天仍算開放（含當日）。
 *  回傳 "" ＝可兌換，否則回一句給學生看的理由。班網櫥窗也會把未開放的品項整列濾掉
 *  （sync-notion.mjs openWindow()），這裡是伺服器端那道真的關——前端濾掉只是視覺。 */
function openWindowReason_(storeProps, itemName) {
  const d = (storeProps["開放期間"] || {}).date || null;
  if (!d) return "";
  const today = today_();
  const from = (d.start || "").slice(0, 10);
  const to = (d.end || "").slice(0, 10);
  const md = iso => iso.slice(5).replace("-", "/");
  if (from && today < from) return "「" + itemName + "」" + md(from) + " 才開放兌換喔！";
  if (to && today > to) return "「" + itemName + "」的兌換期間已經到 " + md(to) + " 結束囉！";
  return "";
}

function unlockOf_(storeProps) {
  const n = k => Math.max(0, Math.round(Number((storeProps[k] || {}).number) || 0));
  return { xp: n("解鎖總XP"), merit: n("解鎖貢獻XP") };
}

// XP 門檻：通過回 ""，否則回「還差總 XP N／貢獻 XP M」
function xpBlockReason_(fin, unlock) {
  const lackXp = Math.max(0, unlock.xp - fin.xp);
  const lackMerit = Math.max(0, unlock.merit - fin.xpMerit);
  if (!lackXp && !lackMerit) return "";
  const parts = [];
  if (lackXp) parts.push("總 XP " + lackXp);
  if (lackMerit) parts.push("貢獻 XP " + lackMerit);
  return "還差" + parts.join("／") + "（目前總 XP " + fin.xp + "、貢獻 XP " + fin.xpMerit + "）";
}

// 兌換資格規則：REDEEM_RULES[品項] = fn(token, { stuId, from, to }) → "" 通過／原因。
// 之後別的品項要加兌換條件，只加一條規則。
const REDEEM_RULES = {};
REDEEM_RULES[FREE_CLEAN_TICKET] = function (token, ctx) {
  // 兌換當週（申請日所在週一 ～ 今天）紀錄庫事件描述逐字＝「打掃未達標」（與 f24 tallyBySeat 同撈法）
  const res = queryDS_(token, DS_LOG, { filter: { and: [
    { property: "事件描述", title: { equals: "打掃未達標" } },
    { property: "學生", relation: { contains: ctx.stuId } },
    { property: "日期", date: { on_or_after: ctx.from } },
    { property: "日期", date: { on_or_before: ctx.to } },
  ] }, page_size: 1 });
  if (res.code !== 200) return "查不到打掃紀錄（紀錄庫回應 " + res.code + "），請稍後再試";
  return (res.data.results || []).length ? "這週打掃被登記「需改進（未達標）」，下週再來換喔" : "";
};

// 兌換資格總檢：XP 門檻 → 品項規則。fin 可傳入已算好的財務（省一次帳本查詢）
function redeemEligibility_(token, stuId, itemName, unlock, from, to, fin) {
  if ((unlock.xp || unlock.merit) && !fin) fin = studentFinance_(token, stuId);
  if ((unlock.xp || unlock.merit) && !fin) return { reason: "XP 計算失敗，請稍後再試", fin: null };
  let reason = (unlock.xp || unlock.merit) ? xpBlockReason_(fin, unlock) : "";
  if (!reason && REDEEM_RULES[itemName]) reason = REDEEM_RULES[itemName](token, { stuId: stuId, from: from, to: to });
  return { reason: reason, fin: fin || null };
}

// 使用條件：USE_RULES[品項] = fn(券, ctx) → "" 可用／原因。券需有 seat、got（核可時間）。
// ctx 由 useContext_ 一次撈好，清單裡每張券共用，不必各查一次。
const USE_RULES = {};
USE_RULES[FREE_CLEAN_TICKET] = function (t, ctx) {
  if (ctx.error) return ctx.error;
  const got = taipeiDate_(t.got);
  if (!got) return "查不到核可日，無法判斷哪一週能用";
  const allowMon = addDays_(mondayOf_(got), 7);
  if (ctx.monday < allowMon) return "兌換後的下一週才能用（" + md_(allowMon) + " 起）";
  if (ctx.monday > allowMon) return "只能在兌換後的下一週（" + md_(allowMon) + "～" + md_(addDays_(allowMon, 6)) + "）使用，已過期，可作廢或退費";
  if (ctx.freeCleanUses.some(u => u.seat === t.seat)) return "這週已經用過一張免打掃券（一週限用一張）";
  const mates = {};
  for (const g of ctx.cleanGroups) {
    if (g.indexOf(t.seat) < 0) continue;
    for (const s of g) if (s !== t.seat) mates[s] = true;
  }
  const clash = ctx.freeCleanUses.find(u => u.date === ctx.today && mates[u.seat]);
  if (clash) return "同組的座號 " + clash.seat + " 今天已經用了免打掃券（同組同一天限一人）";
  return "";
};

// 使用條件共用資料：本週用過的免打掃券＋打掃組成員
function useContext_(token) {
  const today = today_();
  const ctx = { today: today, monday: mondayOf_(today), freeCleanUses: [], cleanGroups: [], error: "" };
  // 本週用過的免打掃券：「已使用次數」>0 才算（老師撤銷後會變 0，不算）
  let cursor = null;
  do {
    const payload = { filter: { and: [
      { property: "品項", rich_text: { equals: FREE_CLEAN_TICKET } },
      { property: "已使用次數", number: { greater_than: 0 } },
      { property: "最近使用", date: { on_or_after: ctx.monday } },
    ] }, page_size: 100 };
    if (cursor) payload.start_cursor = cursor;
    const res = queryDS_(token, DS_REDEEM, payload);
    if (res.code !== 200) { ctx.error = "查不到本週使用紀錄（兌換申請回應 " + res.code + "），請稍後再試"; return ctx; }
    for (const page of res.data.results || []) {
      const p = page.properties || {};
      ctx.freeCleanUses.push({
        seat: Math.floor(Number((p["座號"] || {}).number) || 0),
        date: (((p["最近使用"] || {}).date) || {}).start || "",
      });
    }
    cursor = res.data.has_more ? res.data.next_cursor : null;
  } while (cursor);
  // 打掃組：類型＝打掃、有勾顯示；成員座號半形逗號分隔（與 f24 seatsOf 同規則，濾掉空字串以免變成座號 0）
  const duty = queryDS_(token, DS_DUTIES, { filter: { and: [
    { property: "類型", select: { equals: "打掃" } },
    { property: "顯示", checkbox: { equals: true } },
  ] }, page_size: 100 });
  if (duty.code !== 200) { ctx.error = "查不到打掃分組（工作分配回應 " + duty.code + "），請稍後再試"; return ctx; }
  for (const page of duty.data.results || []) {
    const raw = (((page.properties || {})["成員座號"] || {}).rich_text || []).map(t => t.plain_text).join("");
    const seats = raw.split(/[,、，\s]+/).map(x => x.trim()).filter(Boolean).map(Number)
      .filter(n => Number.isInteger(n) && n > 0);
    if (seats.length) ctx.cleanGroups.push(seats);
  }
  return ctx;
}

function queryDS_(token, dsId, payload) {
  return notionV_(token, "data_sources/" + dsId + "/query", "post", payload, NOTION_VERSION_DS);
}

// ---------- 工具 ----------

function notion_(token, path, method, payload) {
  return notionV_(token, path, method, payload, NOTION_VERSION);
}

function notionV_(token, path, method, payload, version) {
  const opts = {
    method: method,
    headers: {
      Authorization: "Bearer " + token,
      "Notion-Version": version,
      "Content-Type": "application/json",
    },
    muteHttpExceptions: true,
  };
  if (payload !== null && payload !== undefined) opts.payload = JSON.stringify(payload);
  const res = UrlFetchApp.fetch("https://api.notion.com/v1/" + path, opts);
  const code = res.getResponseCode();
  let data = {};
  try { data = JSON.parse(res.getContentText()); } catch (err) {}
  return { code: code, data: data };
}

// 學年欄位鐵則：西元年 − 1911 −（月份 < 8 ? 1 : 0）；以寫入當下的台北時間為準
// ── v2.6 週次：帳本列的「週次」不能空 ───────────────────────────────────────
// 為什麼要補：存摺與學習報告是按「週次」字串分組的，代理寫的列（兌換扣款、退費、提案 XP）
// 原本全部留空，那些錢就落在「無週次」，老師與家長在週視圖裡看不到（2026-09-12 抽查發現）。
// 唯一出處＝班網 weeks.json（不自行推算，寫法一漂就整批對不上）；查無（假期）就留空，不亂填。
const WEEKS_URL = "https://flyshan2010.github.io/class-website/data/weeks.json";
function weekLabel_(dateStr) {
  const d = String(dateStr || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "";
  const cache = CacheService.getScriptCache();
  let raw = cache.get("weeks_json");
  if (!raw) {
    try {
      const res = UrlFetchApp.fetch(WEEKS_URL, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) return "";
      raw = res.getContentText();
      cache.put("weeks_json", raw, 21600); // 6 小時；週次表一學期才變一次
    } catch (e) { return ""; }
  }
  let data;
  try { data = JSON.parse(raw); } catch (e) { return ""; }
  const terms = (data && data["學期"]) || [];
  for (let i = 0; i < terms.length; i++) {
    const weeks = terms[i]["週"] || [];
    for (let j = 0; j < weeks.length; j++) {
      const w = weeks[j];
      if (w["起"] && w["迄"] && d >= w["起"] && d <= w["迄"]) return w["標籤"] || "";
      const pre = w["預排日"] || [];
      for (let k = 0; k < pre.length; k++) if (String(pre[k]).slice(0, 10) === d) return w["標籤"] || "";
    }
  }
  return "";
}

function schoolYear_() {
  const now = new Date();
  const y = Number(Utilities.formatDate(now, "Asia/Taipei", "yyyy"));
  const m = Number(Utilities.formatDate(now, "Asia/Taipei", "MM"));
  return String(y - 1911 - (m < 8 ? 1 : 0));
}

function sanitizeFilename_(name) {
  return name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "attachment";
}

// 檔名加時戳，避免同名覆蓋且方便辨識批次
function stampName_(name) {
  const ts = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyyMMdd-HHmmss");
  return ts + "_" + name;
}

// ---------- 動作：🪑 排座頁（v2.14，DJ 線，SPEC_座位編排.md §5／§6） ----------
// seat_get：讀名冊（座號、姓名、性別）、「座位表」列、🪑 座位條件（有效＋現行學年）。
// seat_apply：驗格式 → 封存舊座位表成「座位表（X月）」→ 寫新座位表並回讀 → 條件比對（新增建列、不在清單的改「已取消」）→ 觸發同步。
// ⚠️ 健康類（front 需坐前面）只存老師電腦瀏覽器：收到任何不在白名單的代碼，整筆拒絕（不寫任何東西）。
const DS_SETTINGS = "166cce91-e6f1-456e-9275-097d71207b9b"; // ⚙️ 網站設定與關於我們
const DS_SEATCOND = "a98130b0-26ff-4599-b830-83aaa8049fe0"; // 🪑 座位條件（私有，sync 不讀）
const SEAT_GRID_ITEM = "座位表";
const SEAT_SOLO = { distract: "易分心", tall: "身高高", needhelp: "需協助", tutor: "小老師" };
const SEAT_PAIR = { chat: "愛聊天", conflict: "易衝突", pos: "能互助" };
const SEAT_MONTH = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];

function plain_(prop) {
  if (!prop) return "";
  const arr = prop.title || prop.rich_text || [];
  return arr.map(function (x) { return x.plain_text != null ? x.plain_text : ((x.text || {}).content || ""); }).join("");
}

// 分頁撈完整個查詢；任何一頁失敗回 null（呼叫端要擋下，不可當成「沒有資料」）
function queryAllDS_(token, dsId, payload) {
  const rows = [];
  let cursor = null;
  do {
    const p = JSON.parse(JSON.stringify(payload || {}));
    p.page_size = 100;
    if (cursor) p.start_cursor = cursor;
    const res = queryDS_(token, dsId, p);
    if (res.code !== 200) return null;
    (res.data.results || []).forEach(function (r) { rows.push(r); });
    cursor = res.data.has_more ? res.data.next_cursor : null;
  } while (cursor);
  return rows;
}

// 現行學年在學名冊：[{seat, name, sex, id}]；失敗回 null
function seatRoster_(token, year) {
  const rows = queryAllDS_(token, DS_ROSTER, { filter: { and: [
    { property: "在學", checkbox: { equals: true } },
    { property: "學年", select: { equals: year } },
  ] } });
  if (!rows) return null;
  return rows.map(function (pg) {
    const p = pg.properties || {};
    return { seat: Number((p["座號"] || {}).number), name: plain_(p["姓名"]), sex: (((p["性別"] || {}).select) || {}).name || "", id: pg.id };
  }).filter(function (s) { return Number.isInteger(s.seat) && s.seat > 0; })
    .sort(function (a, b) { return a.seat - b.seat; });
}

// 「⚙️ 網站設定」所有「座位表…」列（含封存列，用來判斷封存名是否已存在）
function seatSettingRows_(token) {
  const rows = queryAllDS_(token, DS_SETTINGS, { filter: { property: "項目", title: { starts_with: SEAT_GRID_ITEM } } });
  if (!rows) return null;
  return rows.map(function (pg) {
    const p = pg.properties || {};
    return { id: pg.id, item: plain_(p["項目"]).trim(), content: plain_(p["內容"]), edited: pg.last_edited_time || "", created: pg.created_time || "" };
  });
}

function seatCondRows_(token, year) {
  return queryAllDS_(token, DS_SEATCOND, { filter: { and: [
    { property: "狀態", select: { equals: "有效" } },
    { property: "學年", select: { equals: year } },
  ] } });
}

function relIds_(prop) { return ((prop || {}).relation || []).map(function (r) { return normId_(r.id); }); }

function seatGet_(props) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const year = schoolYear_();
  const roster = seatRoster_(token, year);
  if (!roster) return { ok: false, error: "讀不到👥學生名冊" };
  if (!roster.length) return { ok: false, error: "名冊沒有 " + year + " 學年在學的學生" };
  const settings = seatSettingRows_(token);
  if (!settings) return { ok: false, error: "讀不到⚙️網站設定" };
  const gridRow = settings.filter(function (r) { return r.item === SEAT_GRID_ITEM; })[0];
  const condRows = seatCondRows_(token, year);
  if (!condRows) return { ok: false, error: "讀不到🪑座位條件（Notion 打開該資料庫 → ⋯ → 連線 → 加入代理用的整合）" };
  const seatOf = {};
  roster.forEach(function (s) { seatOf[normId_(s.id)] = s.seat; });
  const KIND = {};
  Object.keys(SEAT_SOLO).forEach(function (k) { KIND[SEAT_SOLO[k]] = k; });
  Object.keys(SEAT_PAIR).forEach(function (k) { KIND[SEAT_PAIR[k]] = k; });
  const conditions = [], skipped = [];
  condRows.forEach(function (pg) {
    const p = pg.properties || {};
    const kind = KIND[(((p["條件"] || {}).select) || {}).name || ""];
    const a = seatOf[relIds_(p["學生"])[0]], b = seatOf[relIds_(p["對象"])[0]];
    const title = plain_(p["名稱"]);
    // 對不到人（轉出、關聯空白）或條件不認得 → 不猜，列出來給老師看
    if (!kind || !a || (SEAT_PAIR[kind] && !b)) { skipped.push(title || pg.id); return; }
    conditions.push(SEAT_PAIR[kind] ? { seat: a, kind: kind, other: b } : { seat: a, kind: kind });
  });
  return {
    ok: true, year: year,
    students: roster.map(function (s) { return { seat: s.seat, name: s.name, sex: s.sex }; }),
    grid: gridRow ? gridRow.content : "",
    gridMissing: !gridRow,
    // 確認框顯示的封存名，與 seat_apply 同一支算法
    archivePreview: gridRow ? seatArchiveName_(seatArchiveMonth_(gridRow, today_()), settings.map(function (r) { return r.item; })) : "",
    // 封存座位表（新→舊）給「📂 從封存的座位表開始」；只回座號，不含姓名
    archives: settings.filter(function (r) { return r.item !== SEAT_GRID_ITEM && r.item.indexOf(SEAT_GRID_ITEM + "（") === 0; })
      .sort(function (a, b) { return a.created < b.created ? 1 : a.created > b.created ? -1 : 0; })
      .map(function (r) { return { name: r.item, grid: r.content }; }),
    conditions: conditions,
    skipped: skipped,
  };
}

// 座位表文字 → 座號陣列（格式同 build-duties.mjs／seat-plan-core.js）；錯誤丟白話訊息
function seatParseGrid_(text) {
  const lines = String(text || "").split(/\r?\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
  if (!lines.length) throw new Error("座位表是空的");
  const seats = [];
  lines.forEach(function (line, r) {
    line.split(/[,，]/).forEach(function (c) {
      c = c.trim();
      if (!c || c === "-" || c === "－") return;
      const n = Number(c);
      if (!Number.isInteger(n) || n <= 0) throw new Error("座位表第" + (r + 1) + "行的「" + c + "」不是座號");
      seats.push(n);
    });
  });
  return { lines: lines, seats: seats };
}

// 驗條件清單 → 去重後的 [{seat, kind, other?, key}]；不合格丟白話訊息（整筆拒絕）
function seatNormConditions_(list, rosterSeats) {
  if (!Array.isArray(list)) throw new Error("條件清單格式錯誤");
  const out = {};
  list.forEach(function (c) {
    const kind = String((c || {}).kind || ""), seat = Number((c || {}).seat);
    if (!SEAT_SOLO[kind] && !SEAT_PAIR[kind]) throw new Error("條件代碼「" + kind + "」不能存雲端（健康類只存老師電腦），整筆未寫入");
    if (!rosterSeats[seat]) throw new Error("條件裡的座號" + seat + " 不在名冊");
    if (SEAT_SOLO[kind]) {
      if (c.other != null) throw new Error("「" + SEAT_SOLO[kind] + "」不用填對象");
      out[seat + "|" + kind] = { seat: seat, kind: kind, key: seat + "|" + kind };
      return;
    }
    const other = Number(c.other);
    if (!rosterSeats[other]) throw new Error("人際對象座號" + c.other + " 不在名冊");
    if (other === seat) throw new Error("座號" + seat + " 不能和自己配對");
    const key = Math.min(seat, other) + "↔" + Math.max(seat, other);   // 同一對只留一筆（後寫蓋前寫）
    out[key] = { seat: seat, kind: kind, other: other, key: key };
  });
  return Object.keys(out).map(function (k) { return out[k]; });
}

// 封存名（v2.15 老師 11/08 裁定）：用「現行座位表是哪個月寫進去的」命名＝「座位表」列的 last_edited_time（臺北時間）月份。
// 例：11/08 套用的座位，同月再微調或 12 月換新時都封存成「座位表（十一月）」。讀不到編輯時間才退回「套用日的上個月」。
// 國字月份沿用「座位表（九月）」慣例；已存在就加（2）（3）
function seatMonthOf_(ymd) {
  const y = Number(String(ymd).slice(0, 4)), m = Number(String(ymd).slice(5, 7));
  return { label: SEAT_MONTH[m - 1] + "月", year: String(y - 1911 - (m < 8 ? 1 : 0)) };
}
function seatPrevMonth_(todayYmd) {
  const y = Number(String(todayYmd).slice(0, 4)), m = Number(String(todayYmd).slice(5, 7));
  return seatMonthOf_(m === 1 ? (y - 1) + "-12" : y + "-" + ("0" + (m - 1)).slice(-2));
}
// v2.16：month 另帶 stamp＝這份座位開始使用的時間（臺北，yyyy-MM-dd-HHmm，老師 11/08 指定格式），讀不到就沒有
function seatArchiveMonth_(gridRow, todayYmd) {
  const t = gridRow && gridRow.edited ? new Date(gridRow.edited) : null;
  // 臺灣無日光節約，固定 +8 小時換成臺北時間（不經 Utilities，測試也能驗）
  if (t && !isNaN(t.getTime())) {
    const iso = new Date(t.getTime() + 8 * 3600e3).toISOString();   // 2026-11-08T01:26:00.000Z（已是臺北時刻）
    const m = seatMonthOf_(iso.slice(0, 10));
    m.stamp = iso.slice(0, 10) + "-" + iso.slice(11, 13) + iso.slice(14, 16);
    return m;
  }
  return seatPrevMonth_(todayYmd);
}
function seatArchiveName_(month, existingItems) {
  const base = SEAT_GRID_ITEM + "（" + month.label + "）" + (month.stamp || "");
  const has = {};
  existingItems.forEach(function (x) { has[x] = true; });
  if (!has[base]) return base;
  for (let i = 2; ; i++) if (!has[base + "（" + i + "）"]) return base + "（" + i + "）";
}

function seatCondTitle_(c) {
  return SEAT_PAIR[c.kind] ? "座號" + c.seat + "↔" + c.other + " " + SEAT_PAIR[c.kind] : "座號" + c.seat + " " + SEAT_SOLO[c.kind];
}

function seatApply_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const year = schoolYear_(), today = today_();

  // ① 驗格式（任何一項不合 → 什麼都不寫）
  const roster = seatRoster_(token, year);
  if (!roster) return { ok: false, error: "讀不到👥學生名冊，沒有寫入任何東西" };
  const rosterSeats = {}, idOf = {};
  roster.forEach(function (s) { rosterSeats[s.seat] = true; idOf[s.seat] = s.id; });
  let parsed, wanted;
  try {
    parsed = seatParseGrid_(body.grid);
    const seen = {};
    parsed.seats.forEach(function (n) {
      if (!rosterSeats[n]) throw new Error("座位表的座號" + n + " 不在名冊");
      if (seen[n]) throw new Error("座位表的座號" + n + " 重複");
      seen[n] = true;
    });
    if (parsed.seats.length !== roster.length) {
      const miss = roster.filter(function (s) { return !seen[s.seat]; }).map(function (s) { return s.seat; });
      throw new Error("座位表 " + parsed.seats.length + " 人，名冊 " + roster.length + " 人" + (miss.length ? "（沒排到：座號" + miss.join("、") + "）" : ""));
    }
    wanted = seatNormConditions_(body.conditions, rosterSeats);
  } catch (err) {
    return { ok: false, error: err.message + "，沒有寫入任何東西" };
  }
  const gridText = parsed.lines.join("\n");

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const settings = seatSettingRows_(token);
    if (!settings) return { ok: false, error: "讀不到⚙️網站設定，沒有寫入任何東西" };
    const gridRow = settings.filter(function (r) { return r.item === SEAT_GRID_ITEM; })[0];
    if (!gridRow) return { ok: false, error: "⚙️網站設定找不到「座位表」列，沒有寫入任何東西" };
    const condRows = seatCondRows_(token, year);
    if (!condRows) return { ok: false, error: "讀不到🪑座位條件，沒有寫入任何東西" };

    // ② 封存舊座位表（內容沒變就不封存）
    let archived = null;
    const oldText = String(gridRow.content || "").split(/\r?\n+/).map(function (l) { return l.trim(); }).filter(Boolean).join("\n");
    if (oldText && oldText !== gridText) {
      const month = seatArchiveMonth_(gridRow, today);
      archived = seatArchiveName_(month, settings.map(function (r) { return r.item; }));
      const res = notionV_(token, "pages", "post", {
        parent: { type: "data_source_id", data_source_id: DS_SETTINGS },
        properties: {
          "項目": { title: [{ text: { content: archived } }] },
          "內容": rt_(oldText),
          "說明": rt_("【封存・不公布】" + month.year + " 學年" + month.label + "座位表（" + today + " 排座頁換新時封存），供以後排座位參考。格式同「座位表」列。班網只讀「座位表」這一列，名稱不是「座位表」的列都不會公開；請勿把本列項目改名成「座位表」。"),
        },
      }, NOTION_VERSION_DS);
      if (res.code !== 200) return { ok: false, error: "封存舊座位表失敗（Notion " + res.code + "），沒有改座位表" };
    }

    // ③ 寫新座位表並回讀比對
    const up = notionV_(token, "pages/" + gridRow.id, "patch", { properties: { "內容": rt_(gridText) } }, NOTION_VERSION_DS);
    if (up.code !== 200) return { ok: false, archived: archived, error: "寫入座位表失敗（Notion " + up.code + "）" + (archived ? "；舊座位表已封存成「" + archived + "」" : "") };
    const back = notionV_(token, "pages/" + gridRow.id, "get", null, NOTION_VERSION_DS);
    const backText = back.code === 200 ? plain_((back.data.properties || {})["內容"]).trim() : null;
    if (backText !== gridText) return { ok: false, archived: archived, error: "座位表寫入後回讀不一致，請到 Notion 檢查「座位表」列" };

    // ④ 條件比對：key 相同且條件相同 → 保留；其餘有效列改「已取消」；清單多出的建新列
    const seatOf = {};
    roster.forEach(function (s) { seatOf[normId_(s.id)] = s.seat; });
    const LABEL2KIND = {};
    Object.keys(SEAT_SOLO).forEach(function (k) { LABEL2KIND[SEAT_SOLO[k]] = k; });
    Object.keys(SEAT_PAIR).forEach(function (k) { LABEL2KIND[SEAT_PAIR[k]] = k; });
    const wantByKey = {};
    wanted.forEach(function (c) { wantByKey[c.key] = c; });
    const kept = {};
    const errors = [];
    let cancelled = 0, added = 0;
    condRows.forEach(function (pg) {
      const p = pg.properties || {};
      const kind = LABEL2KIND[(((p["條件"] || {}).select) || {}).name || ""];
      const a = seatOf[relIds_(p["學生"])[0]], b = seatOf[relIds_(p["對象"])[0]];
      let key = null;
      if (kind && a && SEAT_SOLO[kind]) key = a + "|" + kind;
      else if (kind && a && b && SEAT_PAIR[kind]) key = Math.min(a, b) + "↔" + Math.max(a, b);
      const w = key && wantByKey[key];
      if (w && w.kind === kind && !kept[key]) { kept[key] = true; return; }
      const res = notionV_(token, "pages/" + pg.id, "patch", { properties: { "狀態": { select: { name: "已取消" } } } }, NOTION_VERSION_DS);
      if (res.code === 200) cancelled++; else errors.push("取消「" + plain_(p["名稱"]) + "」失敗（" + res.code + "）");
    });
    wanted.forEach(function (c) {
      if (kept[c.key]) return;
      const propsNew = {
        "名稱": { title: [{ text: { content: seatCondTitle_(c) } }] },
        "學生": { relation: [{ id: idOf[c.seat] }] },
        "條件": { select: { name: SEAT_PAIR[c.kind] || SEAT_SOLO[c.kind] } },
        "狀態": { select: { name: "有效" } },
        "學年": { select: { name: year } },
      };
      if (SEAT_PAIR[c.kind]) propsNew["對象"] = { relation: [{ id: idOf[c.other] }] };
      const res = notionV_(token, "pages", "post", { parent: { type: "data_source_id", data_source_id: DS_SEATCOND }, properties: propsNew }, NOTION_VERSION_DS);
      if (res.code === 200) added++; else errors.push("新增「" + seatCondTitle_(c) + "」失敗（" + res.code + "）");
    });

    // ⑤ 同步班網
    const sync = triggerSync_(props);
    const result = { ok: errors.length === 0, archived: archived, added: added, cancelled: cancelled, sync: sync };
    if (errors.length) result.error = "座位表已更新，但有 " + errors.length + " 筆條件沒寫進去：" + errors.join("；");
    return result;
  } finally {
    lock.releaseLock();
  }
}

// ---------- 動作：檢核台跨電腦同步（v2.11） ----------
// 班級管理系統（class-manager）把 localStorage 裡的檢核台狀態存一份副本在指令碼屬性，換電腦時跟著走。
// 每個鍵一筆中繼 CMS_M_<短名>＝{rev 版次, at 時間, dev 哪台, n 分片數}，值切片存 CMS_V_<短名>_<i>。
// 版次不合就拒收（兩台都改過），由前端問老師用哪一份——這裡絕不自動覆蓋。

// 白名單：憑證只碰得到這幾個鍵（與 class-manager/assets/js/sync.js 的 KEYS 一致）
const SYNC_KEYS = [
  "classManager.events.v1", "classManager.homework.v3", "classManager.routine.v2",
  "classManager.seats.v2", "classManager.groups.v1", "classManager.board.v1", "classManager.stats.v1",
  "quizErrors.draft.v1"   // v2.13 班網錯題紀錄表的登記（座號＋扣分）
];
const SYNC_CHUNK = 2500;   // 每片字元數：中文 3 bytes → 最多 7.5KB，低於指令碼屬性單值 9KB 上限
const SYNC_MAX = 120000;   // 單鍵字元上限（指令碼屬性總量 500KB）

function syncShort_(key) { return key.replace("classManager.", "").replace(/[^A-Za-z0-9]/g, "_"); }

/** v2.13 錯題紀錄表的考卷：讀「📝 平時卷」每頁內文第一個 json 程式碼框（format quiz-exam/1）。
 *  佔位列（還沒建錯題表、內文沒有考卷）只列在 skipped，不算錯。含答案 → 只在口令通過後回傳。 */
const DS_QUIZ = "51c1c08f-78b4-4352-85f6-e45fb7361c2a"; // 📝 平時卷（錯題分析用・含答案勿公開）
function quizExams_(props) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const q = queryDS_(token, DS_QUIZ, { page_size: 100 });
  if (q.code !== 200) return { ok: false, error: "讀不到📝平時卷（Notion 資料庫要加入代理用的整合）：HTTP " + q.code + " " + String((q.data || {}).message || "").slice(0, 100) };
  const rows = q.data.results || [];
  const exams = [], skipped = [];
  rows.forEach(function (page) {
    const title = ((page.properties["卷id"] || {}).title || []).map(function (x) { return x.plain_text; }).join("");
    try {
      const r = notionV_(token, "blocks/" + page.id + "/children?page_size=100", "get", null, NOTION_VERSION_DS);
      if (r.code !== 200) throw new Error("HTTP " + r.code);
      const kids = r.data.results || [];
      const code = kids.filter(function (b) { return b.type === "code"; })[0];
      if (!code) { skipped.push(title); return; }
      const e = JSON.parse(code.code.rich_text.map(function (x) { return x.plain_text; }).join(""));
      if (e.format !== "quiz-exam/1") { skipped.push(title); return; }
      exams.push(e);
    } catch (err) { skipped.push(title + "（" + String(err.message || err).slice(0, 60) + "）"); }
  });
  const all = props.getProperties();
  let usage = 0;
  Object.keys(all).forEach(function (k) { usage += k.length + String(all[k]).length; });
  return { ok: true, exams: exams, skipped: skipped, usage: usage };
}

/** 口令通過後配對：回裝置憑證（沒有就產生一組） */
function syncPair_(props) {
  let secret = props.getProperty("SYNC_SECRET");
  if (!secret) {
    secret = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
    props.setProperty("SYNC_SECRET", secret);
  }
  return { ok: true, secret: secret };
}

function syncAuth_(props, body) {
  const secret = props.getProperty("SYNC_SECRET");
  if (!secret || String(body.secret || "") !== secret) {
    return { ok: false, unpaired: true, error: "這台電腦的同步憑證已失效，請到教師專區輸入口令重新配對" };
  }
  return null;
}

function syncMeta_(all, key) {
  try { return JSON.parse(all["CMS_M_" + syncShort_(key)] || "null"); } catch (err) { return null; }
}

/** 讀：回每個鍵的 {rev, at, dev}；版次和前端手上的（have）不同才附值 v */
function stateGet_(props, body) {
  const bad = syncAuth_(props, body);
  if (bad) return bad;
  const all = props.getProperties();
  const have = body.have || {};
  const items = {};
  SYNC_KEYS.forEach(function (key) {
    const m = syncMeta_(all, key);
    if (!m) return;
    const it = { rev: m.rev, at: m.at, dev: m.dev };
    if (Number(have[key]) !== m.rev) {
      let v = "";
      for (let i = 0; i < m.n; i++) v += all["CMS_V_" + syncShort_(key) + "_" + i] || "";
      it.v = v;
    }
    items[key] = it;
  });
  return { ok: true, items: items };
}

/** 寫：items=[{k, v, base}]；base＝前端上次看到的版次，和現況不同就拒收（conflict），其餘鍵照寫 */
function statePut_(props, body) {
  const bad = syncAuth_(props, body);
  if (bad) return bad;
  const list = Array.isArray(body.items) ? body.items : [];
  const dev = String(body.dev || "").slice(0, 40);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const all = props.getProperties();
    const results = {};
    list.forEach(function (item) {
      const key = String(item.k || "");
      if (SYNC_KEYS.indexOf(key) < 0) { results[key] = { ok: false, error: "不支援的資料" }; return; }
      const v = typeof item.v === "string" ? item.v : "";
      if (v.length > SYNC_MAX) { results[key] = { ok: false, error: "資料太大，沒有同步" }; return; }
      const cur = syncMeta_(all, key);
      const curRev = cur ? cur.rev : 0;
      if ((Number(item.base) || 0) !== curRev) {
        results[key] = { ok: false, conflict: true, rev: curRev, at: cur ? cur.at : "", dev: cur ? cur.dev : "" };
        return;
      }
      const short = syncShort_(key);
      const n = Math.ceil(v.length / SYNC_CHUNK);
      const write = {};
      for (let i = 0; i < n; i++) write["CMS_V_" + short + "_" + i] = v.substr(i * SYNC_CHUNK, SYNC_CHUNK);
      const meta = { rev: curRev + 1, at: new Date().toISOString(), dev: dev, n: n };
      write["CMS_M_" + short] = JSON.stringify(meta);   // 值與中繼同一次寫入
      props.setProperties(write);
      for (let j = n; j < (cur ? cur.n : 0); j++) props.deleteProperty("CMS_V_" + short + "_" + j);   // 變短時清掉舊分片
      results[key] = { ok: true, rev: meta.rev, at: meta.at };
    });
    return { ok: true, results: results };
  } finally {
    lock.releaseLock();
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// 換權限後在編輯器手動執行一次，完成授權（之後不會再用到）
function authorize() {
  ScriptApp.getProjectTriggers(); // v2.21：讓授權視窗一起要「管理觸發器」權限（自學星圖落地用）
  Logger.log("授權完成");
}

// ---------- 動作：📰 校刊挑選（v2.17，SPEC_校刊挑選.md） ----------
// yearbook_list：讀「📊 學生學習報告」本學年「作文批改」列（原文、題目、等第、文體）＋名冊姓名＋已繳交標記。
// yearbook_mark：老師繳交後回寫——選入的列寫「校刊投稿」＝115上／115下、「校刊定稿」＝〔順序・主題〕、題目、定稿內文（各起一行）；
//   同學期先前標過但這次沒選的列清空（重交以最後一次為準）。寫完回讀核對，對不上就回錯。
// ⚠️ 作文含學生姓名與原文，只走教師口令；sync-notion 不讀這兩欄，不會進公開班網。
const DS_REPORTS = "10dbe7ca-291b-4501-a2b4-2ac30f53a7f1"; // 📊 學生學習報告
const YB_MARK = "校刊投稿", YB_FINAL = "校刊定稿", YB_POLISH = "校刊微修建議";
const YB_MIN = 2, YB_MAX = 5;

// 學期：8–1 月＝上、2–7 月＝下（與學年欄位同一刀：8 月起算新學年）
function ybSem_(ymd) {
  const m = Number(String(ymd || "").slice(5, 7));
  if (!m) return "";
  return (m >= 8 || m === 1) ? "上" : "下";
}

// rich_text 每段上限 2000 字，切成 1900 一段
function ybRich_(s) {
  const out = [];
  s = String(s || "");
  for (let i = 0; i < s.length; i += 1900) out.push({ type: "text", text: { content: s.substr(i, 1900) } });
  return out;
}

function ybEssays_(token, year) {
  const roster = seatRoster_(token, year);
  if (!roster) return { error: "讀不到👥學生名冊" };
  const byId = {}, bySeat = {};
  roster.forEach(function (s) { byId[normId_(s.id)] = s; bySeat[s.seat] = s; });
  const rows = queryAllDS_(token, DS_REPORTS, { filter: { and: [
    { property: "報告類型", select: { equals: "作文批改" } },
    { property: "學年", select: { equals: year } },
  ] } });
  if (!rows) return { error: "讀不到📊學生學習報告（作文批改列）" };
  const essays = rows.map(function (pg) {
    const p = pg.properties || {};
    // 學生以「學生檔案」關聯為準；關聯空白才退回座號欄
    const stu = byId[relIds_(p["學生檔案"])[0]] || bySeat[Number((p["座號"] || {}).number)] || null;
    const period = plain_(p["期間"]).trim();
    let date = /^\d{4}-\d{2}-\d{2}/.test(period) ? period.slice(0, 10) : "";
    if (!date && pg.created_time) date = new Date(new Date(pg.created_time).getTime() + 8 * 3600e3).toISOString().slice(0, 10);
    return {
      id: pg.id,
      sid: stu ? stu.id : "",                        // v2.19 寫紀錄庫亮點用（學生關聯）
      seat: stu ? stu.seat : (Number((p["座號"] || {}).number) || 0),
      name: stu ? stu.name : "",                     // 空白＝對不到名冊，前端標「需人工」不給選
      title: plain_(p["作文_題目"]).trim(),
      genre: (((p["作文_文體"] || {}).select) || {}).name || "",
      grade: (((p["作文_總評等第"] || {}).select) || {}).name || "",
      date: date,
      sem: ybSem_(date),
      text: plain_(p["作文_原文"]),
      mark: (((p[YB_MARK] || {}).select) || {}).name || "",
      final: plain_(p[YB_FINAL]),
      polish: plain_(p[YB_POLISH]),                  // v2.18 一鍵微修（格式見 yearbook-core.js parsePolish）
    };
  }).filter(function (e) { return e.text || e.final; });
  return { essays: essays };
}

function ybList_(props) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const year = schoolYear_();
  const r = ybEssays_(token, year);
  if (r.error) return { ok: false, error: r.error };
  return { ok: true, year: year, essays: r.essays };
}

function ybMark_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const sem = String(body.sem || "");
  if (sem !== "上" && sem !== "下") return { ok: false, error: "學期只能是上或下" };
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length < YB_MIN || items.length > YB_MAX) return { ok: false, error: "篇數要 " + YB_MIN + "–" + YB_MAX + " 篇，整筆未寫入" };
  const year = schoolYear_(), label = year + sem;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cur = ybEssays_(token, year);
    if (cur.error) return { ok: false, error: cur.error };
    const byId = {};
    cur.essays.forEach(function (e) { byId[normId_(e.id)] = e; });
    // 先全部驗過才寫（任何一篇不合就整筆不寫）
    const seats = {}, want = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i] || {}, e = byId[normId_(it.id)];
      if (!e) return { ok: false, error: "第 " + (i + 1) + " 篇不是本學年的作文批改列，整筆未寫入" };
      if (!e.name) return { ok: false, error: "〈" + e.title + "〉對不到名冊學生，整筆未寫入" };
      if (e.mark && e.mark !== label) return { ok: false, error: "〈" + e.title + "〉已在 " + e.mark + " 入選過，整筆未寫入" };
      if (seats[e.seat]) return { ok: false, error: "座號 " + e.seat + " 選了兩篇（一人限一件），整筆未寫入" };
      seats[e.seat] = true;
      const title = String(it.title || "").trim(), text = String(it.text || "").replace(/\r/g, ""), theme = String(it.theme || "").trim();
      if (!theme || theme.length > 30) return { ok: false, error: "第 " + (i + 1) + " 篇沒有選主題，整筆未寫入" };
      if (!title || title.length > 60) return { ok: false, error: "第 " + (i + 1) + " 篇題目空白或太長，整筆未寫入" };
      if (!text.trim() || text.length > 6000) return { ok: false, error: "第 " + (i + 1) + " 篇內文空白或太長，整筆未寫入" };
      // 第一行〔順序・主題〕讓換電腦時帶回順序與主題，老師在 Notion 也看得懂
      want.push({ id: e.id, sid: e.sid, title: title, final: "〔" + (i + 1) + "・" + theme + "〕\n" + title + "\n" + text });
    }
    const wantIds = {};
    want.forEach(function (w) { wantIds[normId_(w.id)] = true; });
    const clear = cur.essays.filter(function (e) { return e.mark === label && !wantIds[normId_(e.id)]; });
    const fails = [];
    clear.forEach(function (e) {
      const res = notionV_(token, "pages/" + e.id, "patch", { properties: { [YB_MARK]: { select: null }, [YB_FINAL]: { rich_text: [] } } }, NOTION_VERSION_DS);
      if (res.code !== 200) fails.push(e.title || e.id);
    });
    want.forEach(function (w) {
      const res = notionV_(token, "pages/" + w.id, "patch", { properties: { [YB_MARK]: { select: { name: label } }, [YB_FINAL]: { rich_text: ybRich_(w.final) } } }, NOTION_VERSION_DS);
      if (res.code !== 200) fails.push(w.id);
    });
    if (fails.length) return { ok: false, error: "有 " + fails.length + " 列沒寫進 Notion（" + fails.join("、") + "），請再按一次" };
    // 回讀核對：本學期標記＝這次選的那幾篇，定稿逐字相同
    const back = ybEssays_(token, year);
    if (back.error) return { ok: false, error: "已寫入但回讀失敗：" + back.error };
    const marked = back.essays.filter(function (e) { return e.mark === label; });
    const bad = want.filter(function (w) {
      const e = marked.filter(function (x) { return normId_(x.id) === normId_(w.id); })[0];
      return !e || e.final !== w.final;
    });
    if (bad.length || marked.length !== want.length) return { ok: false, error: "回讀核對不符（標記 " + marked.length + " 篇／應為 " + want.length + " 篇），請重新整理後再交一次" };
    // v2.19 亮點＋加幣：寫紀錄庫（事件id 防重複；週結才入帳，仍走待入帳）
    const coin = ybCoin_(token, year, label, want, clear);
    return { ok: true, label: label, count: want.length, cleared: clear.length, at: Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm"),
      coinNew: coin.created, coinKept: coin.kept, coinFail: coin.fails, coinWarn: coin.warn };
  } finally {
    lock.releaseLock();
  }
}

// v2.20：入選只記亮點（→ 週報亮點），不加班幣（老師 2026-11-08：只給學校獎勵）。金幣影響＝0，週結只撈 ≠0 的列，不會入帳
const YB_COIN = 0;
function ybLogRow_(token, eid) {
  const res = queryDS_(token, DS_LOG, { filter: { property: "事件id", rich_text: { equals: eid } }, page_size: 1 });
  if (res.code !== 200) return null;
  return (res.data.results || [])[0] || false;
}
function ybCoin_(token, year, label, want, clear) {
  const out = { created: 0, kept: 0, fails: [], warn: [] };
  const day = today_(), wk = weekLabel_(day);
  want.forEach(function (w) {
    const eid = "yb:" + normId_(w.id), cur = ybLogRow_(token, eid);
    if (cur === null) { out.fails.push(w.title); return; }
    if (cur) { out.kept++; return; }                          // 已記過（重交同一篇）→ 不重複發
    const res = notionV_(token, "pages", "post", {
      parent: { type: "data_source_id", data_source_id: DS_LOG },
      properties: {
        "事件描述": { title: [{ text: { content: ("作文〈" + w.title + "〉獲選校刊（" + label + "）").slice(0, 120) } }] },
        "學生": { relation: [{ id: w.sid }] },
        "日期": { date: { start: day } },
        "週次": { rich_text: [{ text: { content: wk } }] },
        "學年": { select: { name: year } },
        "類別": { select: { name: "亮點" } },
        "正負向": { select: { name: "＋" } },
        "科目": { select: { name: "國語" } },
        "金幣影響": { number: YB_COIN },
        "事件id": { rich_text: [{ text: { content: eid } }] },
        "備註": { rich_text: [{ text: { content: "📰 校刊挑選頁繳交時自動記錄；學校另發獎狀＋家長會禮券，不加班幣" } }] },
      },
    }, NOTION_VERSION_DS);
    if (res.code === 200) out.created++; else out.fails.push(w.title);
  });
  // 重交時被換掉的作品：已發的亮點不自動扣回（可能已週結入帳），交給老師
  clear.forEach(function (e) {
    const cur = ybLogRow_(token, "yb:" + normId_(e.id));
    if (cur) out.warn.push("座號 " + e.seat + "〈" + e.title + "〉");
  });
  return out;
}

// ---------- 動作：✨ 校刊一鍵微修（v2.18，SPEC_校刊挑選.md §7） ----------
// 老師在編排區按「✨ 微修」→ 把目前底稿（含老師已改過的字）寫進「校刊微修建議」＝「〔待微修・時間〕\n底稿」；
// 之後老師對 Claude Code 說「校刊微修」，skill 讀〔待微修〕列、改完過程式把關（改動 ≤5%）才寫回〔微修〕。
// 格式必須與 assets/js/yearbook-core.js 的 polishPending 一致（scripts/yearbook-proxy.test.mjs 交叉驗證）。
function ybPolish_(props, body) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return { ok: false, error: "尚未設定 NOTION_TOKEN" };
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length || items.length > YB_MAX) return { ok: false, error: "一次送 1–" + YB_MAX + " 篇，未送出" };
  const year = schoolYear_();
  const at = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm");
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const cur = ybEssays_(token, year);
    if (cur.error) return { ok: false, error: cur.error };
    const byId = {};
    cur.essays.forEach(function (e) { byId[normId_(e.id)] = e; });
    const want = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i] || {}, e = byId[normId_(it.id)];
      if (!e) return { ok: false, error: "第 " + (i + 1) + " 篇不是本學年的作文批改列，未送出" };
      if (!e.name) return { ok: false, error: "〈" + e.title + "〉對不到名冊學生，未送出" };
      const text = String(it.text || "").replace(/\r/g, "");
      if (!text.trim() || text.length > 3000) return { ok: false, error: "〈" + e.title + "〉內文空白或太長，未送出" };
      want.push({ id: e.id, title: e.title, v: "〔待微修・" + at + "〕\n" + text });
    }
    const fails = [];
    want.forEach(function (w) {
      const res = notionV_(token, "pages/" + w.id, "patch", { properties: { [YB_POLISH]: { rich_text: ybRich_(w.v) } } }, NOTION_VERSION_DS);
      if (res.code !== 200) fails.push(w.title || w.id);
    });
    if (fails.length) return { ok: false, error: "有 " + fails.length + " 篇沒寫進 Notion（" + fails.join("、") + "），請再按一次" };
    const back = ybEssays_(token, year);
    if (back.error) return { ok: false, error: "已寫入但回讀失敗：" + back.error };
    const map = {};
    back.essays.forEach(function (e) { map[normId_(e.id)] = e.polish; });
    const bad = want.filter(function (w) { return map[normId_(w.id)] !== w.v; });
    if (bad.length) return { ok: false, error: "回讀核對不符 " + bad.length + " 篇，請重新整理後再送一次" };
    return { ok: true, count: want.length, at: at };
  } finally {
    lock.releaseLock();
  }
}

// ---------- 動作：🧭 輔導紀錄（v2.32，ClassOS_v3.5_藍圖/SPEC_輔導紀錄.md） ----------
// counsel_load：本學年談話紀錄、個案、在學名冊、「可以找來談談」名單。counsel_student：一位學生近 30 天的班級紀錄與成績。
// counsel_save：新增／修改（同一支驗證；處理方式＝個案輔導時一併開個案）。counsel_mark：已登錄／追蹤完成／處室已回覆。counsel_case：結案／改回進行中。
// ⚠️ 全部驗教師口令。輔導內容只在 Notion 與這次回應裡：不寫 Logger、不寫指令碼屬性、不放 CacheService（快取只放「送出id → 頁面 id」）。
const DS_TALK = "43eb1f9d-7e45-81ac-a16f-000b60007d6e";    // 🗣️ 輔導談話紀錄（一次談話一列）
const DS_COUNSEL = "2ed53a28-1cad-4aed-a028-a72dc21422af"; // 🧭 個案輔導（只放個案）
const CN_SCHOOL = "臺南市立崑山國民小學";
const CN_TOPICS = ["生活常規", "人際互動", "學習情況及態度"];
const CN_CASE_TOPICS = ["生活常規", "人際互動"];            // 個案只限這兩類（老師 2026-12-22）
const CN_HANDLES = ["告誡", "持續追蹤", "個案輔導", "轉介處室"];
const CN_CAT = { "生活指導": "生活常規", "生活技能": "生活常規", "人際互動": "人際互動", "課堂表現": "學習情況及態度", "作業": "學習情況及態度", "評量": "學習情況及態度", "亮點": "亮點" };
const CN_MARKS = { reg: "已登錄校務系統", tracked: "追蹤完成", replied: "處室已回覆" };
const CN_OPEN = ["進行中", "持續觀察"];

// 讀取遇 429／5xx 重試、寫入只在 429 重試（寫入遇 5xx 可能已生效，重送會重複）
function cnNotion_(token, path, method, payload, isRead) {
  let res = { code: 0, data: {} };
  for (let i = 0; i < 3; i++) {
    if (i) Utilities.sleep(1000 * i);
    res = notionV_(token, path, method, payload, NOTION_VERSION_DS);
    if (res.code !== 429 && !(isRead && res.code >= 500)) return res;
  }
  return res;
}
// 分頁撈完；任何一頁失敗就丟錯（不可把「讀不到」當成「沒有紀錄」）
function cnQuery_(token, ds, filter, label) {
  const rows = [];
  let cursor = null;
  do {
    const p = { page_size: 100 };
    if (filter) p.filter = filter;
    if (cursor) p.start_cursor = cursor;
    const res = cnNotion_(token, "data_sources/" + ds + "/query", "post", p, true);
    if (res.code !== 200) throw new Error("讀不到" + label + "，Notion 回應 " + res.code);
    (res.data.results || []).forEach(function (r) { rows.push(r); });
    cursor = res.data.has_more ? res.data.next_cursor : null;
  } while (cursor);
  return rows;
}
function cnSel_(p) { return (((p || {}).select) || {}).name || ""; }
function cnDate_(p) { return String((((p || {}).date) || {}).start || "").slice(0, 10); }
function cnYear_(ymd) { return String(Number(ymd.slice(0, 4)) - 1911 - (Number(ymd.slice(5, 7)) < 8 ? 1 : 0)); }
function cnYmd_(s) { // 合法的西元日期才回原字串
  s = String(s || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : "";
}
function cnToken_(props) {
  const t = props.getProperty("NOTION_TOKEN");
  if (!t) throw new Error("尚未設定 NOTION_TOKEN");
  return t;
}
function cnRoster_(token) {
  const roster = seatRoster_(token, schoolYear_());
  if (!roster || !roster.length) throw new Error("讀不到👥學生名冊");
  return roster;
}

function cnTalkView_(pg) {
  const p = pg.properties || {};
  return {
    id: pg.id, seat: Number((p["座號"] || {}).number) || 0, date: cnDate_(p["日期"]),
    year: cnSel_(p["學年"]), term: cnSel_(p["學期"]), grade: Number((p["年級"] || {}).number) || 0,
    topics: ((p["談話主題"] || {}).multi_select || []).map(function (x) { return x.name; }),
    who: plain_(p["晤談對象"]), body: plain_(p["輔導內容要點"]), school: plain_(p["記錄者學校"]),
    handle: cnSel_(p["處理方式"]), next: cnDate_(p["下次談話日期"]), tracked: !!(p["追蹤完成"] || {}).checkbox,
    why: plain_(p["重大情形"]), help: plain_(p["外部協助"]), office: plain_(p["轉介處室"]),
    replied: !!(p["處室已回覆"] || {}).checkbox, reg: !!(p["已登錄校務系統"] || {}).checkbox,
    caseId: (((p["個案"] || {}).relation || [])[0] || {}).id || "", created: pg.created_time || "",
  };
}
function cnCaseView_(pg) {
  const p = pg.properties || {};
  return { id: pg.id, seat: Number((p["座號"] || {}).number) || 0, title: plain_(p["個案"]), type: cnSel_(p["類型"]), status: cnSel_(p["狀態"]),
    start: cnDate_(p["開始日期"]), check: cnDate_(p["預定檢核日"]) };
}

// 輕微常規（上學遲到、潔牙）不列入：老師 2026-09-25 裁定，判法同 class-report 證據鏈原則 8
function cnMinor_(p) {
  return /^(arrive|teeth)-/.test(plain_(p["事件id"])) || /上學遲到|潔牙/.test(plain_(p["事件描述"]));
}
// 「可以找來談談」：近 14 天同一類別、有程度的負向紀錄 ≥3 筆，或單筆程度 3；談過之後（含當天）的紀錄才算。只提醒，不開案。
function cnSuggest_(token, roster, talks, today) {
  const rows = cnQuery_(token, DS_LOG, { and: [
    { property: "日期", date: { on_or_after: addDays_(today, -13) } },
    { property: "正負向", select: { equals: "－" } },
    { property: "程度", number: { greater_than_or_equal_to: 1 } },
  ] }, "📝班經與學習紀錄庫");
  const seatOf = {}, last = {}, cnt = {};
  roster.forEach(function (s) { seatOf[normId_(s.id)] = s.seat; });
  talks.forEach(function (t) { t.topics.forEach(function (a) { const k = t.seat + "|" + a; if (!last[k] || t.date > last[k]) last[k] = t.date; }); });
  rows.forEach(function (pg) {
    const p = pg.properties || {}, cat = cnSel_(p["類別"]), topic = CN_CAT[cat], d = cnDate_(p["日期"]);
    if (!topic || topic === "亮點" || d > today || cnMinor_(p)) return;
    relIds_(p["學生"]).forEach(function (id) {
      const seat = seatOf[id];
      if (!seat || (last[seat + "|" + topic] && d <= last[seat + "|" + topic])) return;
      const k = seat + "|" + cat, c = cnt[k] || (cnt[k] = { seat: seat, cat: cat, topic: topic, n: 0, major: false });
      c.n++;
      if (Number((p["程度"] || {}).number) >= 3) c.major = true;
    });
  });
  return Object.keys(cnt).map(function (k) { return cnt[k]; }).filter(function (c) { return c.n >= 3 || c.major; })
    .sort(function (a, b) { return (b.major - a.major) || (b.n - a.n) || (a.seat - b.seat); });
}

function counselLoad_(props) {
  const token = cnToken_(props), year = schoolYear_(), today = today_();
  const roster = cnRoster_(token), byYear = { property: "學年", select: { equals: year } };
  const talks = cnQuery_(token, DS_TALK, byYear, "🗣️輔導談話紀錄").map(cnTalkView_);
  const cases = cnQuery_(token, DS_COUNSEL, byYear, "🧭個案輔導").map(cnCaseView_);
  return { ok: true, year: year, today: today, school: CN_SCHOOL,
    roster: roster.map(function (s) { return { seat: s.seat, name: s.name }; }),
    talks: talks, cases: cases, suggest: cnSuggest_(token, roster, talks, today) };
}

function counselStudent_(props, body) {
  const token = cnToken_(props), seat = Number(body.seat), today = today_();
  const stu = cnRoster_(token).filter(function (s) { return s.seat === seat; })[0];
  if (!stu) return { ok: false, error: "座號 " + body.seat + " 不在名冊" };
  const rows = cnQuery_(token, DS_LOG, { and: [
    { property: "學生", relation: { contains: stu.id } },
    { property: "日期", date: { on_or_after: addDays_(today, -29) } },
  ] }, "📝班經與學習紀錄庫");
  const items = [];
  rows.forEach(function (pg) {
    const p = pg.properties || {}, cat = cnSel_(p["類別"]), d = cnDate_(p["日期"]);
    if (!CN_CAT[cat] || d > today) return;                    // 事務通知、沒有類別的列不顯示
    if (plain_(p["事件描述"]) === "常規未達成") return;         // 檢核台跟著潔牙那筆一起送的統計列，重複且沒有內容
    const score = (p["分數"] || {}).number;
    items.push({ date: d, topic: CN_CAT[cat], cat: cat, sign: cnSel_(p["正負向"]), text: plain_(p["事件描述"]),
      subj: cnSel_(p["科目"]), exam: plain_(p["評量名稱"]), score: score == null ? null : score });
  });
  return { ok: true, seat: seat, items: items };
}

const CN_TAIL = /\n?【處理方式】[^\n]*\s*$/;                    // 系統附加的最後一行
function cnHandleLine_(v) {
  if (v.handle === "告誡") return "告誡";
  if (v.handle === "持續追蹤") return "持續追蹤，" + v.next.replace(/-/g, "/") + " 再談";
  if (v.handle === "個案輔導") return "個案輔導，協助：" + v.help;
  return "轉介" + v.office;
}
// 前端送來的一筆 → 驗過的欄位；不合格丟白話訊息（整筆不寫）
function cnCheck_(body, today) {
  const s = function (k, max, label) {
    const t = String(body[k] == null ? "" : body[k]).replace(/\r/g, "").trim();
    if (t.length > max) throw new Error(label + "太長（上限 " + max + " 字）");
    return t;
  };
  const v = { seat: Number(body.seat), date: cnYmd_(body.date), grade: Number(body.grade), who: s("who", 100, "晤談對象"), handle: s("handle", 10, "處理方式"),
    next: "", why: "", help: "", office: "" };
  const text = s("body", 6000, "輔導內容要點").replace(CN_TAIL, "").trim();
  if (!v.date) throw new Error("日期不正確");
  if (v.date > today) throw new Error("談話日期不能晚於今天");
  if (cnYear_(v.date) !== cnYear_(today)) throw new Error("談話日期不在本學年");
  if (!(v.grade >= 1 && v.grade <= 6 && Math.floor(v.grade) === v.grade)) throw new Error("年級不正確");
  v.topics = CN_TOPICS.filter(function (t) { return (Array.isArray(body.topics) ? body.topics : []).indexOf(t) >= 0; });
  if (!v.topics.length) throw new Error("還沒選談話主題");
  if (!v.who) throw new Error("還沒填晤談對象");
  if (!text) throw new Error("還沒填輔導內容要點");
  if (/【晤談內容】\s*(【|$)/.test(text)) throw new Error("「晤談內容」還是空白");
  if (v.handle && CN_HANDLES.indexOf(v.handle) < 0) throw new Error("處理方式不正確");
  if (v.handle === "持續追蹤") {
    v.next = cnYmd_(body.next);
    if (!v.next || v.next <= v.date) throw new Error("下次談話日期要晚於這次談話日期");
  }
  if (v.handle === "個案輔導") {
    if (!v.topics.some(function (t) { return CN_CASE_TOPICS.indexOf(t) >= 0; })) throw new Error("個案只限「生活常規」或「人際互動」");
    v.why = s("why", 1500, "重大情形"); v.help = s("help", 200, "外部協助");
    if (!v.why) throw new Error("開個案要寫下重大情形");
    if (!v.help) throw new Error("開個案要填外部協助；不需要外部人力時請改選「持續追蹤」");
  }
  if (v.handle === "轉介處室") {
    v.office = s("office", 60, "轉介處室");
    if (!v.office) throw new Error("還沒填要轉介的處室");
  }
  v.body = text + (v.handle ? "\n【處理方式】" + cnHandleLine_(v) : "");
  return v;
}
function cnText_(s) { return { rich_text: ybRich_(s) }; }
// 讀一筆談話紀錄（即時讀取，不受查詢索引延遲影響）；不是這張表的頁一律不給改
function cnTalkPage_(token, id) {
  const pid = normId_(id);
  if (!/^[0-9a-f]{32}$/.test(pid)) throw new Error("紀錄編號不正確");
  const res = cnNotion_(token, "pages/" + pid, "get", null, true);
  const par = (res.data || {}).parent || {};
  if (res.code !== 200 || !sameId_(par.data_source_id, DS_TALK) || res.data.archived || res.data.in_trash) throw new Error("找不到這筆輔導紀錄，請重新整理");
  return res.data;
}
function cnCaseNote_(v) { return "【重大情形】" + v.why + "\n【外部協助】" + v.help; }

// 個案：該生已有進行中的生活輔導個案就接上去，沒有才新開。
function cnEnsureCase_(token, v, stu, oldNote, linkedId) {
  let page = null;
  if (linkedId) {
    const r = cnNotion_(token, "pages/" + normId_(linkedId), "get", null, true);
    if (r.code !== 200) throw new Error("讀不到原本的個案");
    if (!r.data.archived && !r.data.in_trash) page = r.data;
  }
  if (!page) page = cnQuery_(token, DS_COUNSEL, { and: [
    { property: "座號", number: { equals: v.seat } },
    { property: "學年", select: { equals: cnYear_(v.date) } },
    { property: "類型", select: { equals: "生活輔導" } },
  ] }, "🧭個案輔導").filter(function (pg) { return CN_OPEN.indexOf(cnSel_(pg.properties["狀態"])) >= 0; })[0] || null;
  if (page) {
    // 個案內容還是系統上次寫的那一段才跟著改；老師或 class-counsel 補過就不動
    const cur = plain_(page.properties["B-行為（先兆與脈絡）"]);
    if (oldNote && cur === oldNote && cur !== cnCaseNote_(v)) {
      const u = cnNotion_(token, "pages/" + page.id, "patch", { properties: { "B-行為（先兆與脈絡）": cnText_(cnCaseNote_(v)) } }, false);
      if (u.code !== 200) throw new Error("個案的重大情形沒更新");
    }
    return page.id;
  }
  const topic = v.topics.filter(function (t) { return CN_CASE_TOPICS.indexOf(t) >= 0; })[0];
  const res = cnNotion_(token, "pages", "post", { parent: { type: "data_source_id", data_source_id: DS_COUNSEL }, properties: {
    "個案": { title: [{ text: { content: "生活輔導_" + topic + "_" + (v.seat < 10 ? "0" : "") + v.seat } }] },
    "類型": { select: { name: "生活輔導" } }, "狀態": { select: { name: "進行中" } }, "功能假設": { select: { name: "待觀察" } },
    "座號": { number: v.seat }, "學生": { relation: [{ id: stu.id }] }, "學年": { select: { name: cnYear_(v.date) } },
    "開始日期": { date: { start: v.date } }, "預定檢核日": { date: { start: addDays_(v.date, 14) } },
    "B-行為（先兆與脈絡）": cnText_(cnCaseNote_(v)),
  } }, false);
  if (res.code !== 200) throw new Error("Notion 回應 " + res.code);
  return res.data.id;
}

function counselSave_(props, body) {
  const token = cnToken_(props);
  const sendId = String(body.sendId || "");
  if (!/^[\w-]{8,64}$/.test(sendId)) return { ok: false, error: "送出編號不正確，請重新整理頁面" };
  let v;
  try { v = cnCheck_(body, today_()); } catch (e) { return { ok: false, error: e.message + "，未儲存" }; }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const stu = cnRoster_(token).filter(function (s) { return s.seat === v.seat; })[0];
    if (!stu) return { ok: false, error: "座號 " + body.seat + " 不在名冊，未儲存" };
    // 逾時後重按同一筆：用送出id 找回上次已寫進去的那一列，改寫它而不是再建一列
    const cache = CacheService.getScriptCache();
    let id = String(body.id || "") || cache.get("cn:" + sendId) || "";
    if (!id) id = (cnQuery_(token, DS_TALK, { property: "送出id", rich_text: { equals: sendId } }, "🗣️輔導談話紀錄")[0] || {}).id || "";
    const old = id ? cnTalkView_(cnTalkPage_(token, id)) : null;
    if (old && old.seat !== v.seat) return { ok: false, error: "這筆紀錄是另一位學生的，未儲存" };
    const sameTrack = !!old && old.handle === "持續追蹤" && v.handle === "持續追蹤" && old.next === v.next;
    const sameRefer = !!old && old.handle === "轉介處室" && v.handle === "轉介處室" && old.office === v.office;
    const propsOut = {
      "紀錄": { title: [{ text: { content: v.date + "_" + (v.seat < 10 ? "0" : "") + v.seat } }] },
      "學生": { relation: [{ id: stu.id }] }, "座號": { number: v.seat },
      "日期": { date: { start: v.date } }, "學年": { select: { name: cnYear_(v.date) } }, "學期": { select: { name: ybSem_(v.date) } }, "年級": { number: v.grade },
      "談話主題": { multi_select: v.topics.map(function (t) { return { name: t }; }) },
      "晤談對象": cnText_(v.who), "輔導內容要點": cnText_(v.body), "記錄者學校": cnText_(CN_SCHOOL),
      "處理方式": { select: v.handle ? { name: v.handle } : null }, "下次談話日期": { date: v.next ? { start: v.next } : null },
      "追蹤完成": { checkbox: sameTrack && old.tracked },
      "重大情形": cnText_(v.why), "外部協助": cnText_(v.help), "轉介處室": cnText_(v.office),
      "處室已回覆": { checkbox: sameRefer && old.replied },
      "已登錄校務系統": { checkbox: false },                    // 改過就要重新登錄
    };
    if (!old) propsOut["送出id"] = cnText_(sendId);
    const res = old
      ? cnNotion_(token, "pages/" + old.id, "patch", { properties: propsOut }, false)
      : cnNotion_(token, "pages", "post", { parent: { type: "data_source_id", data_source_id: DS_TALK }, properties: propsOut }, false);
    if (res.code !== 200) return { ok: false, error: "沒有存進 Notion（回應 " + res.code + "），內容還在畫面上，請再按一次儲存" };
    id = res.data.id;
    cache.put("cn:" + sendId, id, 21600);

    // 紀錄已存好；下面任何一步失敗都只加提醒，不讓老師以為紀錄沒存
    const warn = [];
    if (v.handle === "個案輔導") {
      try {
        const oldNote = old && old.handle === "個案輔導" ? cnCaseNote_(old) : "";
        const cid = cnEnsureCase_(token, v, stu, oldNote, old ? old.caseId : "");
        if (!old || !sameId_(old.caseId, cid)) {
          const l = cnNotion_(token, "pages/" + id, "patch", { properties: { "個案": { relation: [{ id: cid }] } } }, false);
          if (l.code !== 200) throw new Error("個案沒有接上這筆紀錄");
        }
      } catch (e) { warn.push("紀錄已存，但個案沒開成（" + e.message + "）。請打開這筆按「修改」再儲存一次"); }
    } else if (old && old.caseId) {
      // 改掉個案輔導：只解除關聯；個案不自動刪除或結案，交給老師
      const l = cnNotion_(token, "pages/" + id, "patch", { properties: { "個案": { relation: [] } } }, false);
      warn.push(l.code === 200 ? "已改掉處理方式；原本開的個案還在「個案與轉介」，不需要時請按「標記結案」" : "原本的個案沒有解除關聯，請再儲存一次");
    }
    if (body.trackOf && !sameId_(body.trackOf, id)) {
      try {
        const src = cnTalkView_(cnTalkPage_(token, body.trackOf));
        if (src.seat !== v.seat || src.handle !== "持續追蹤") throw new Error("原紀錄不符");
        const t = cnNotion_(token, "pages/" + src.id, "patch", { properties: { "追蹤完成": { checkbox: true } } }, false);
        if (t.code !== 200) throw new Error("Notion 回應 " + t.code);
      } catch (e) { warn.push("紀錄已存，但上次那筆沒有標成追蹤完成，請在清單按「標記追蹤完成」"); }
    }
    // 回讀核對（內容逐字相同才算存好）
    const back = cnTalkView_(cnTalkPage_(token, id));
    if (back.body !== v.body || back.date !== v.date || back.who !== v.who || back.handle !== v.handle) return { ok: false, error: "已寫入但回讀核對不符，請再按一次儲存" };
    return { ok: true, talk: back, warn: warn };
  } finally {
    lock.releaseLock();
  }
}

function counselMark_(props, body) {
  const token = cnToken_(props), field = CN_MARKS[String(body.field || "")];
  if (!field || typeof body.value !== "boolean") return { ok: false, error: "標記項目不正確" };
  const cur = cnTalkView_(cnTalkPage_(token, body.id));
  if (body.field === "tracked" && cur.handle !== "持續追蹤") return { ok: false, error: "這筆不是持續追蹤" };
  if (body.field === "replied" && cur.handle !== "轉介處室") return { ok: false, error: "這筆不是轉介處室" };
  const res = cnNotion_(token, "pages/" + cur.id, "patch", { properties: { [field]: { checkbox: body.value } } }, false);
  if (res.code !== 200) return { ok: false, error: "標記沒存進去（Notion 回應 " + res.code + "），請再按一次" };
  const back = cnTalkView_(cnTalkPage_(token, cur.id));
  if (back[body.field] !== body.value) return { ok: false, error: "回讀核對不符，請重新整理後再按一次" };
  return { ok: true, talk: back };
}

function counselCase_(props, body) {
  const token = cnToken_(props), pid = normId_(body.id);
  if (typeof body.closed !== "boolean" || !/^[0-9a-f]{32}$/.test(pid)) return { ok: false, error: "個案編號不正確" };
  const get = function () {
    const r = cnNotion_(token, "pages/" + pid, "get", null, true);
    if (r.code !== 200 || !sameId_(((r.data || {}).parent || {}).data_source_id, DS_COUNSEL)) throw new Error("找不到這個個案");
    return cnCaseView_(r.data);
  };
  get();
  const status = body.closed ? "結案" : "進行中";
  const res = cnNotion_(token, "pages/" + pid, "patch", { properties: { "狀態": { select: { name: status } } } }, false);
  if (res.code !== 200) return { ok: false, error: "個案狀態沒存進去（Notion 回應 " + res.code + "），請再按一次" };
  const back = get();
  if (back.status !== status) return { ok: false, error: "回讀核對不符，請重新整理後再按一次" };
  return { ok: true, item: back };
}

// =====================================================================================
// ---------- 🌌 自學星圖 so_*（v2.21，SPEC_自學星圖_P2前台與線上紀錄.md §5–§6）----------
// 學生載具 → so_push 寫進「暫存區」（指令碼屬性）立刻回覆；時間觸發器 soFlush 每分鐘把暫存區落地到 Notion。
// 學生動作不驗教師口令，改驗登入憑證（so_login 用座號＋查詢碼換）。查詢碼本身不存在載具、也不存在暫存區（只存指紋）。
// 燈色、星等、秘笈卡、排行一律用下方「rules.mjs（自動產生）」區塊的同一支函式（U83），不在這裡重寫規則。
// 退路：指令碼屬性 SO_PAUSED＝1 → 所有 so_* 回「暫停中」，前台退回試玩模式。
// =====================================================================================
const SO_SITE = "https://flyshan2010.github.io/class-website/data/";
const DS_SO_BOOK = "41ab1f9d-7e45-8171-bb0d-000be3c15679";     // 📚 題本
const DS_SO_PROG = "41ab1f9d-7e45-819c-90b8-000b0870e17e";     // 💾 自學進度
const DS_SO_LOG = "41ab1f9d-7e45-814c-83c1-000b89fcfdf0";      // 🛰️ 自學紀錄
const DS_SO_PROG_SIM = "41bb1f9d-7e45-8171-8630-000b4c3f9633"; // 💾 自學進度（模擬）：只收測試座號
const DS_SO_LOG_SIM = "41bb1f9d-7e45-8188-a73b-000b5f24b177";  // 🛰️ 自學紀錄（模擬）
const SO_TEST_MIN = 901, SO_TEST_MAX = 954;   // 壓力測試座號（§10.3），查詢碼＝指令碼屬性 SO_TEST_KEY
const SO_TOKEN_DAYS = 180;
const SO_MAX_DEV = 5;                          // 每格最多記幾台載具的 seq
const SO_MAX_WAIT = 400;                       // 答案鍵讀不到時最多暫存幾筆待判事件
const SO_CELL_LIMIT = 9000;                    // 指令碼屬性單格上限（bytes）
const SO_GUARD_HIGH = 400 * 1024, SO_GUARD_LOW = 300 * 1024;
const SO_IDLE_DAYS = 14;
const SO_BUSY = { ok: false, retry: true, error: "系統忙碌，稍後自動重送" };
const SO_BAD_LOGIN = { ok: false, error: "座號或查詢碼不正確" };

function soRoute_(props, body) {
  if (body.action === "so_health") return soHealth_(props); // v2.25：健檢用，暫停中也要能查
  if (props.getProperty("SO_PAUSED") === "1") return { ok: false, paused: true, error: "自學星圖暫停中，現在只能試玩、不會記錄" };
  switch (body.action) {
    case "so_login": return soLogin_(props, body);
    case "so_pull": return soPull_(props, body);
    case "so_push": return soPush_(props, body);
    case "so_rank": return soRank_(props, body);
    case "so_test_clear": return soTestClear_(props, body);
    default: return { ok: false, error: "未知的動作：" + body.action };
  }
}

// ---------- 小工具 ----------
function soIsTest_(seat) { return seat >= SO_TEST_MIN && seat <= SO_TEST_MAX; }
function soPad_(seat) { return seat < 10 ? "0" + seat : String(seat); }
function soYearOf_(ymd) { const y = Number(ymd.slice(0, 4)), m = Number(ymd.slice(5, 7)); return String(y - 1911 - (m < 8 ? 1 : 0)); }
function soHour_() { return Number(Utilities.formatDate(new Date(), "Asia/Taipei", "HH")); }
function soBytes_(s) { // UTF-8 位元組數（屬性額度以位元組計）
  let n = 0; s = String(s);
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); n += c < 0x80 ? 1 : c < 0x800 ? 2 : (c >= 0xd800 && c < 0xdc00) ? (i++, 4) : 3; }
  return n;
}
function soHex_(bytes) { return bytes.map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, "0"); }).join(""); }
function soJson_(s, dflt) { if (!s) return dflt; try { return JSON.parse(s); } catch (e) { return dflt; } }
function soChunks_(text) { // Notion 文字欄一段 ≤2,000 字：切成 ≤1,900 字，盡量切在換行
  const out = []; let s = String(text || "");
  while (s.length > 1900) { let cut = s.lastIndexOf("\n", 1900); if (cut < 1000) cut = 1900; else cut += 1; out.push(s.slice(0, cut)); s = s.slice(cut); }
  if (s) out.push(s);
  return out.map(function (t) { return { text: { content: t } }; });
}
function soDayDiff_(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }
function soErr_(props, msg) {
  const list = soJson_(props.getProperty("so:err"), []);
  list.push([nowIso_(), String(msg).slice(0, 300)]);
  props.setProperty("so:err", JSON.stringify(list.slice(-20)));
}
// v2.25：系統健檢讀落地狀況（免口令、只回數字，不含座號、頁面 id 與錯誤原文）。
// 429 每次都記、但會自動重試，另外計數；卡住＝格子 dirty 且最後一次改動與最後一次落地都超過 60 分鐘。
const SO_STUCK_MS = 60 * 60e3;
function soHealth_(props) {
  const all = props.getProperties(), now = Date.now(), since = now - 7 * 864e5;
  const err7 = { retry: 0, evict: 0, fail: 0 };
  let lastFail = null, stuck = 0, oldest = 0;
  soJson_(all["so:err"], []).forEach(function (x) {
    if (!(Date.parse(x[0]) >= since)) return;
    const m = String(x[1] || "");
    if (m.indexOf("429 ") === 0) err7.retry++;
    else if (m.indexOf("暫存區超過") === 0) err7.evict++;
    else { err7.fail++; if (!lastFail || Date.parse(x[0]) > Date.parse(lastFail)) lastFail = x[0]; }
  });
  Object.keys(all).forEach(function (k) {
    if (k.indexOf("so:s:") !== 0 && k.indexOf("so:log:") !== 0) return;
    const v = soJson_(all[k], {});
    if (v.dirty !== 1) return;
    const age = now - Math.max(v.at || 0, v.lt || 0);
    if (age > SO_STUCK_MS) { stuck++; oldest = Math.max(oldest, age); }
  });
  return { ok: true, version: PROXY_VERSION, paused: props.getProperty("SO_PAUSED") === "1",
    err7: err7, lastFail: lastFail, stuck: stuck, stuckMaxMin: Math.round(oldest / 60e3) };
}

// 祕密：第一次用到時自己產生（老師不必設）。加鎖避免兩個請求同時產生兩把。
function soSecret_(props) {
  let s = props.getProperty("SO_SECRET");
  if (s) return s;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw new Error("祕密產生忙碌");
  try {
    s = props.getProperty("SO_SECRET");
    if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty("SO_SECRET", s); }
    return s;
  } finally { lock.releaseLock(); }
}
function soFp_(code, secret) {
  return soHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(code) + secret, Utilities.Charset.UTF_8)).slice(0, 8);
}
function soSign_(s, secret) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret)).replace(/=+$/, "").slice(0, 22);
}
function soDayNo_() { return Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 864e5); }

// 名冊快取：{座號:[學生頁 id, 查詢碼指紋]}（6 小時）。只存指紋，不存查詢碼原碼。
function soRoster_(props, force) {
  const cache = CacheService.getScriptCache();
  if (!force) { const hit = soJson_(cache.get("so:roster"), null); if (hit) return hit; }
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return null;
  const rows = queryAllDS_(token, DS_ROSTER, { filter: { and: [
    { property: "在學", checkbox: { equals: true } },
    { property: "學年", select: { equals: schoolYear_() } },
  ] } });
  if (!rows) return null;
  const secret = soSecret_(props), map = {};
  rows.forEach(function (pg) {
    const p = pg.properties || {}, seat = Number((p["座號"] || {}).number), code = plain_(p["查詢碼"]).trim();
    if (Number.isInteger(seat) && seat > 0 && code) map[seat] = [pg.id, soFp_(code, secret)];
  });
  cache.put("so:roster", JSON.stringify(map), 21600);
  return map;
}

// 憑證＝座號.簽發日.碼指紋.簽章；回 {seat, test, sid(學生頁 id)} 或 null
function soAuth_(props, token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 4) return null;
  const seat = Number(parts[0]), day = Number(parts[1]), fp = parts[2];
  if (!Number.isInteger(seat) || !Number.isInteger(day)) return null;
  const secret = props.getProperty("SO_SECRET");
  if (!secret || soSign_(parts.slice(0, 3).join("."), secret) !== parts[3]) return null;
  if (soDayNo_() - day > SO_TOKEN_DAYS || day > soDayNo_() + 1) return null;
  if (soIsTest_(seat)) {
    const k = props.getProperty("SO_TEST_KEY");
    return k && soFp_(k, secret) === fp ? { seat: seat, test: true, sid: null } : null;
  }
  const r = soRoster_(props, false);
  if (!r || !r[seat] || r[seat][1] !== fp) return null; // 老師換了查詢碼 → 指紋不同 → 舊憑證失效
  return { seat: seat, test: false, sid: r[seat][0] };
}

// 班網公開檔（題本清單、答案鍵、行事曆），讀不到回 null，不擋學生
function soFetchJson_(path) {
  try {
    const res = UrlFetchApp.fetch(SO_SITE + path, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return null;
    return JSON.parse(res.getContentText());
  } catch (e) { return null; }
}
function soIndex_() { // {題本代碼: 科目}
  const cache = CacheService.getScriptCache();
  const hit = soJson_(cache.get("so:idx"), null);
  if (hit) return hit;
  const data = soFetchJson_("study-orbit/index.json");
  if (!data || !data.books) return null;
  const map = {};
  data.books.forEach(function (b) { map[b.code] = b.subject; });
  cache.put("so:idx", JSON.stringify(map), 21600);
  return map;
}
// §5.4 答案鍵：{題目ID:[正確答案, 選項盲點]}（6 小時）
function soAnswerKey_(book) {
  const cache = CacheService.getScriptCache();
  const hit = soJson_(cache.get("so:ak:" + book), null);
  if (hit) return hit;
  const data = soFetchJson_("study-orbit/" + book + ".json");
  if (!data || !data.questions) return null;
  const ak = {};
  data.questions.forEach(function (q) { ak[q.id] = [q.answer, q.ob || {}]; });
  const s = JSON.stringify(ak);
  if (s.length < 95000) cache.put("so:ak:" + book, s, 21600);
  return ak;
}
// 停課日：行事曆 type＝放假 的區間（6 小時）；讀不到就只算週末
function soHolidays_() {
  const cache = CacheService.getScriptCache();
  const hit = soJson_(cache.get("so:hol"), null);
  if (hit) return hit;
  const data = soFetchJson_("calendar.json");
  if (!Array.isArray(data)) return [];
  const list = data.filter(function (e) { return e.type === "放假" && e.date; })
    .map(function (e) { return [e.date, e.endDate || e.date]; });
  cache.put("so:hol", JSON.stringify(list), 21600);
  return list;
}
function soSchoolDay_(ymd, hol) {
  const dow = new Date(ymd + "T00:00:00Z").getUTCDay();
  if (dow === 0 || dow === 6) return false;
  return !hol.some(function (h) { return ymd >= h[0] && ymd <= h[1]; });
}
function soPrevSchoolDay_(ymd, hol) {
  let d = ymd;
  for (let i = 0; i < 60; i++) { d = addDays_(d, -1); if (soSchoolDay_(d, hol)) return d; }
  return d;
}
// 連續自學天數：最後自學日 ≥ 今天的「上一個上課日」才算沒斷（假日、停課日沒玩不中斷）
function soStreakNow_(me, today) {
  if (!me.last) return 0;
  if (me.last === today) return me.streak;
  return me.last >= soPrevSchoolDay_(today, soHolidays_()) ? me.streak : 0;
}
function soMe_(props, seat, today) {
  const me = soJson_(props.getProperty("so:me:" + seat), { streak: 0, last: "", today: { date: today, done: [] } });
  if (!me.today || me.today.date !== today) me.today = { date: today, done: [] };
  return me;
}
function soMeView_(me, today) { // v2.26 多回 days（最近 14 個有自學的日子，日期字串；前台用 weekDays() 畫本週七格）
  return { today: { done: me.today.done.length, of: 3, src: me.today.done }, streak: soStreakNow_(me, today), days: (me.days || []).map(dayToStr) };
}
// v2.26 週計數 [本週起算日, …]：換週歸零（教師專區用；P3 SPEC §3.3）
function soWeekCnt_(arr, n) {
  const ws = weekStart(Date.now());
  if (Array.isArray(arr) && arr[0] === ws && arr.length <= n + 1) { while (arr.length < n + 1) arr.push(0); return arr; } // v2.28 wr 由 3 格變 4 格：同週補 0、不歸零
  const out = [ws]; for (let i = 0; i < n; i++) out.push(0); return out;
}
// v2.26 各本的島心鍵（短鍵，例 1-5、3-0）：由班網 index.json 的題本結構推得（islandCore），6 小時快取；讀不到回 null
function soCoreKeys_(book) {
  const cache = CacheService.getScriptCache();
  let map = soJson_(cache.get("so:core"), null);
  if (!map) {
    const data = soFetchJson_("study-orbit/index.json");
    if (!data || !data.books) return null;
    map = {};
    data.books.forEach(function (b) {
      map[b.code] = (((b.structure || {}).islands) || []).map(function (isl) {
        return islandCore({ id: isl.id, levels: (isl.levels || []).map(function (l) { return { code: soShortBs_(b.code, l.code), name: l.name }; }) }).key;
      });
    });
    cache.put("so:core", JSON.stringify(map), 21600);
  }
  return map[book] || [];
}

// 排行摘要（v2.23 起一人一本一格）so:sm:<題本>:<座號> = [星數, 完成關數, 本週星數, 本週起算日]
// 原本整本一格（so:sum:<題本>），每次上傳都要在鎖裡讀＋寫整格；拆開後併進上傳的同一次寫入
function soSumKey_(book, seat) { return "so:sm:" + book + ":" + seat; }
function soSumRow_(cell) {
  const t = totals(decodeSave(cell.save).lv), wk = cell.wk || { weekly: 0, since: "" };
  return [t.stars, t.completed, wk.weekly, wk.since];
}
function soSumOf_(props, book, seat) {
  const row = soJson_(props.getProperty(soSumKey_(book, seat)), null);
  if (!row) return { stars: 0, completed: 0, weekly: 0 };
  return { stars: row[0], completed: row[1], weekly: row[3] === weekStart(Date.now()) ? row[2] : 0 };
}

// ---------- so_login ----------
function soLogin_(props, body) {
  let seat = Math.floor(Number(body.seat));
  const code = String(body.code || "").trim();
  // v2.25 體驗帳號：自己的座號＋體驗碼（指令碼屬性 SO_TEST_KEY）→ 體驗座號 900＋座號（全班試玩不用個人帳號、不碰正式資料）
  const demoKey = props.getProperty("SO_TEST_KEY");
  if (demoKey && code === demoKey && seat >= 1 && seat <= SO_TEST_MAX - 900) seat += 900;
  if (!((seat >= 1 && seat <= 99) || soIsTest_(seat)) || !code) return SO_BAD_LOGIN;
  if (overLimit_("so_login_" + seat, 10)) return { ok: false, error: "嘗試太多次，請等一分鐘再試" };
  const secret = soSecret_(props);
  const fp = soFp_(code, secret);
  if (soIsTest_(seat)) {
    const k = props.getProperty("SO_TEST_KEY");
    if (!k || code !== k) return SO_BAD_LOGIN;
  } else {
    let r = soRoster_(props, false);
    if (!r) return SO_BUSY;
    if (!r[seat] || r[seat][1] !== fp) { // 快取可能是舊的（老師剛改碼）→ 重讀一次
      r = soRoster_(props, true);
      if (!r) return SO_BUSY;
      if (!r[seat] || r[seat][1] !== fp) return SO_BAD_LOGIN;
    }
  }
  const head = seat + "." + soDayNo_() + "." + fp;
  const today = today_();
  const idx = soIndex_() || {};
  soEnsureCells_(props, { seat: seat, test: soIsTest_(seat) }, Object.keys(idx)); // 缺的各本先讀回（一位一次查詢），之後三本拉取不必再查；失敗由拉取補
  const books = Object.keys(idx).map(function (b) { const s = soSumOf_(props, b, seat); s.book = b; s.subject = idx[b]; return s; });
  const v = soMeView_(soMe_(props, seat, today), today);
  return { ok: true, token: head + "." + soSign_(head, secret), seat: seat, books: books, today: v.today, streak: v.streak, days: v.days, tw: soJson_(props.getProperty(soTwKey_(seat)), {}) };
}

// ---------- 暫存區一格 ----------
// so:s:<題本>:<座號> = {save, ver, dirty, ds:{dev:[seq, at]}, pid, at, wk:{weekly, since}, rr(進行中回合), wait(待判事件)}
function soCellKey_(book, seat) { return "so:s:" + book + ":" + seat; }
function soBookOk_(book) {
  if (!/^[a-z]-[a-z0-9]+-[a-z0-9]+$/.test(book)) return false;
  const idx = soIndex_();
  return !idx || !!idx[book]; // 題本清單讀不到時不擋
}

// 從 Notion 自學進度一次讀回這位學生缺的各本（v2.23；原本一本查一次，開場全班同時登入時 Notion 擋下、上傳延後 4 分鐘）
// 回 {題本: 格子}；查詢失敗回 null。被擋（429）等 1–2.5 秒再查，最多 3 次。
function soLoadCells_(props, auth, books) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return null;
  if (auth.test) { // v2.25 體驗座號（9xx）完全不碰 Notion：被逐出或清掉就從頭開始
    const blank = {};
    books.forEach(function (b) { blank[b] = { save: encodeSave(decodeSave(null)), ver: 0, dirty: 0, ds: {}, pid: "", at: Date.now(), wk: { weekly: 0, since: "" } }; });
    return blank;
  }
  const ds = DS_SO_PROG;
  let res = null;
  for (let i = 0; i < 3; i++) {
    res = queryDS_(token, ds, { filter: { property: "座號", number: { equals: auth.seat } },
      sorts: [{ timestamp: "created_time", direction: "descending" }], page_size: 50 });
    if (res.code !== 429) break;
    Utilities.sleep(1000 + Math.floor(Math.random() * 1500));
  }
  if (!res || res.code !== 200) return null;
  const year = soYearOf_(today_()), out = {};
  books.forEach(function (book) {
    const pg = (res.data.results || []).filter(function (r) { return plain_((r.properties || {})["標題"]).indexOf(year + "｜" + book + "｜") === 0; })[0];
    if (!pg) { out[book] = { save: encodeSave(decodeSave(null)), ver: 0, dirty: 0, ds: {}, pid: "", at: Date.now(), wk: { weekly: 0, since: "" } }; return; }
    const p = pg.properties, raw = plain_(p["存檔"]);
    out[book] = {
      save: encodeSave(decodeSave(raw || null)), ver: Number((p["存檔版本"] || {}).number) || 0, dirty: 0, ds: {}, pid: pg.id, at: Date.now(),
      wk: { weekly: Number((p["本週星數"] || {}).number) || 0, since: (((p["本週起算日"] || {}).date) || {}).start || "" },
    };
  });
  return out;
}
// 暫存區缺哪幾本就一次讀回，在鎖裡只補還沒有的格子（別的請求可能剛補好）；失敗回 false
function soEnsureCells_(props, auth, books) {
  const miss = books.filter(function (b) { return !props.getProperty(soCellKey_(b, auth.seat)); });
  if (!miss.length) return true;
  const loaded = soLoadCells_(props, auth, miss);
  if (!loaded) return false;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return false;
  try {
    const w = {};
    miss.forEach(function (b) {
      const k = soCellKey_(b, auth.seat);
      if (props.getProperty(k)) return;
      w[k] = JSON.stringify(loaded[b]); w[soSumKey_(b, auth.seat)] = JSON.stringify(soSumRow_(loaded[b]));
    });
    if (Object.keys(w).length) props.setProperties(w);
  } finally { lock.releaseLock(); }
  return true;
}

// ---------- so_pull ----------
function soPull_(props, body) {
  const auth = soAuth_(props, body.token);
  if (!auth) return { ok: false, relogin: true, error: "請重新登入" };
  const book = String(body.book || "");
  if (!soBookOk_(book)) return { ok: false, error: "沒有這本題本" };
  const key = soCellKey_(book, auth.seat);
  let cell = soJson_(props.getProperty(key), null);
  if (!cell) { // 登入時通常已補好；被逐出或登入時沒讀到才走這裡（缺的各本一次讀回）
    const idx = soIndex_() || {};
    if (!soEnsureCells_(props, auth, idx[book] ? Object.keys(idx) : [book])) return SO_BUSY;
    cell = soJson_(props.getProperty(key), null);
    if (!cell) return SO_BUSY;
  }
  const today = today_(), v = soMeView_(soMe_(props, auth.seat, today), today);
  return { ok: true, book: book, save: cell.save, ver: cell.ver, sum: soSumOf_(props, book, auth.seat), today: v.today, streak: v.streak, days: v.days, tw: soJson_(props.getProperty(soTwKey_(auth.seat)), {}) };
}

function soSumPut_(props, book, seat, cell) {
  props.setProperty(soSumKey_(book, seat), JSON.stringify(soSumRow_(cell)));
}

// ---------- 判對錯（代理端，前台送來的只有選項）----------
function soNorm_(s) { return String(s == null ? "" : s).toUpperCase().replace(/\s/g, ""); }
function soPairs_(s) { const o = {}; soNorm_(s).split(",").forEach(function (x) { if (x) o[x.slice(0, -1)] = x.slice(-1); }); return o; }
function soJudge_(ans, opt) {
  if (String(ans).indexOf(",") < 0) return soNorm_(ans) === soNorm_(opt);
  const a = soPairs_(ans), o = soPairs_(opt), ko = Object.keys(o);
  if (ko.length === 1 && Object.keys(a).length > 1) return a[ko[0]] === o[ko[0]]; // 配合題一對一筆（前台一對一盞燈，P1 §9 第 4 項）
  return Object.keys(a).every(function (k) { return a[k] === o[k]; }) && ko.length === Object.keys(a).length;
}
// 答錯時要發哪些盲點卡：選擇題＝選到的錯誤選項；配合題＝每個配錯的左項（只送一對時只看那一對）
function soWrongBs_(ans, opt, ob) {
  let keys;
  if (String(ans).indexOf(",") < 0) keys = [soNorm_(opt)];
  else {
    const a = soPairs_(ans), o = soPairs_(opt), ko = Object.keys(o);
    keys = (ko.length < Object.keys(a).length ? ko : Object.keys(a)).filter(function (k) { return a[k] !== o[k]; });
  }
  const out = [];
  keys.forEach(function (k) { const b = ob[k]; if (b && out.indexOf(b) < 0) out.push(b); });
  return out;
}
function soShortBs_(book, code) { return code.indexOf(book + "-") === 0 ? code.slice(book.length + 1) : code; }

/**
 * 把事件折進一格（§5.3）。事件：
 *   ["a", 關, 格(1–7), 題目ID, 選項, 提示數, 秒數, 第幾次(1|2)]  闖關作答
 *   ["c", 盲點(關-B序號), 題目ID, 選項, 秒數]                      複習卡冊（不影響燈與星，只改卡）
 *   ["e", 關, 任務來源 r|n|f|""]                                   回合結束
 * 回傳 {lines:[作答明細行], rounds:[回合摘要行], q, c, sec, ended:[關], sumChanged}
 */
function soFold_(cell, book, events, ak, me, today) {
  const m = decodeSave(cell.save);
  const out = { lines: [], rounds: [], q: 0, c: 0, sec: 0, ended: [], sumChanged: false };
  let rr = cell.rr || null, cores;
  const card = function (code, st) {
    const k = soShortBs_(book, code);
    if (st === "t") { m.cd[k] = ["t", today]; m.ok = m.ok.filter(function (x) { return x !== k; }); }
    else if (st === "d") { if (m.cd[k] && m.cd[k][0] === "t") m.cd[k] = ["d", today]; }
    else if (st === "o") { delete m.cd[k]; if (m.ok.indexOf(k) < 0) m.ok.push(k); }
  };
  const doneTask = function (src) { soDoneTask_(me, src); };
  const studied = function () { soStudied_(me, today); };
  events.forEach(function (ev) {
    if (!Array.isArray(ev)) return;
    if (ev[0] === "a") {
      const k = String(ev[1]), slot = Number(ev[2]), qid = String(ev[3]), opt = String(ev[4]);
      const hints = Number(ev[5]) || 0, sec = Math.max(0, Math.round(Number(ev[6]) || 0)), nth = Number(ev[7]) === 2 ? 2 : 1;
      if (!(slot >= 1 && slot <= 7) || !ak[qid]) return;
      const ans = ak[qid][0], ok = soJudge_(ans, opt);
      if (!rr || rr.k !== k || (nth === 1 && slot <= rr.top)) rr = { k: k, L: "xxxxxxx", top: 0, sec: 0, pend: {} };
      rr.top = Math.max(rr.top, slot); rr.sec += sec;
      let light;
      if (nth === 1) {
        if (ok) light = slotLight({ first: true, hinted: hints > 0, fast: isFast(sec) }).light;
        else {
          light = "dark";
          // 一題最多發兩張卡（配合題逐對送，跨事件累計；與前台 cardsFor 同一套）
          const got = (rr.qc = rr.qc || {})[qid] = rr.qc[qid] || [];
          const bs = soWrongBs_(ans, opt, ak[qid][1]).filter(function (b) { if (got.indexOf(b) >= 0) return true; if (got.length >= 2) return false; got.push(b); return true; });
          bs.forEach(function (b) { card(b, "t"); }); rr.pend[slot] = bs;
        }
      } else {
        light = ok ? "silver" : "dark";
        if (ok) (rr.pend[slot] || []).forEach(function (b) { card(b, "d"); });
      }
      rr.L = rr.L.slice(0, slot - 1) + (light === "gold" ? "g" : light === "silver" ? "s" : "x") + rr.L.slice(slot);
      out.lines.push(book + "-" + k + "#" + slot + "," + qid + "," + opt + "," + (ok ? 1 : 0) + "," + hints + "," + sec + "," + nth);
      out.q++; if (ok) out.c++; out.sec += sec;
    } else if (ev[0] === "c") {
      const bsk = String(ev[1]), qid = String(ev[2]), opt = String(ev[3]), sec = Math.max(0, Math.round(Number(ev[4]) || 0));
      if (!ak[qid] || !/^.+-B\d+$/.test(bsk)) return;
      const ok = soJudge_(ak[qid][0], opt), cur = m.cd[bsk];
      if (cur && cur[0] === "d" && soDayDiff_(cur[1], today) >= 7) { // v2.26 cw：到期卡（已克服滿 7 天）的挑戰次數、通過次數
        me.cw = soWeekCnt_(me.cw, 2); me.cw[1]++; if (ok) me.cw[2]++;
      }
      if (!ok) card(bsk, "t");
      else if (cur && cur[0] === "t") card(bsk, "d");
      else if (cur && cur[0] === "d" && soDayDiff_(cur[1], today) >= 7) card(bsk, "o"); // 7 天後確認通過＝結案
      const lv = bsk.replace(/-B\d+$/, "");
      out.lines.push(book + "-" + lv + "#0," + qid + "," + opt + "," + (ok ? 1 : 0) + ",0," + sec + ",1");
      out.q++; if (ok) out.c++; out.sec += sec;
      doneTask("r"); studied();
    } else if (ev[0] === "e") {
      const k = String(ev[1]), src = String(ev[2] || "");
      if (!rr || rr.k !== k) return; // 沒有這一回合的作答（可能已經結算過）
      const gold = (rr.L.match(/g/g) || []).length, silver = (rr.L.match(/s/g) || []).length;
      const res = applyRound(m.lv[k] || [0, 0, 0], gold, silver);
      m.lv[k] = res.record;
      if (passed(gold, silver) && m.sc.indexOf(k) < 0) m.sc.push(k);
      cell.wk = addWeekly(cell.wk || { weekly: 0, since: "" }, res.gained, Date.now());
      if (m.mid && m.mid.k === k) m.mid = null;
      out.rounds.push(book + "-" + k + "," + stars(gold, silver) + "," + gold + "," + silver + "," + (7 - gold - silver) + "," + rr.sec + "," + src);
      out.ended.push(k); out.sumChanged = true;
      if (cores === undefined) cores = soCoreKeys_(book);
      const isCore = cores ? cores.indexOf(k) >= 0 : /-0$/.test(k); // 讀不到結構：只認得虛擬島心
      me.wr = soWeekCnt_(me.wr, 3); me.wr[isCore ? 2 : 1]++; // v2.26 wr：本週課後回合數、島心回合數（v2.28 第 4 格＝塔層次）
      doneTask(src); studied();
      rr = null;
    }
  });
  cell.rr = rr;
  cell.save = encodeSave(m);
  return out;
}

function soDoneTask_(me, src) { // 今日任務：一件事只算一次、最多 3 件
  if ("rnf".indexOf(src) >= 0 && src && me.today.done.indexOf(src) < 0 && me.today.done.length < 3) me.today.done.push(src);
}
function soStudied_(me, today) { // 有完成一回合（或卡冊一張、塔一層）的日子 → 連續自學天數；v2.26 另記 days（只留最近 14 筆）
  const dn = strToDay(today), ds = me.days || (me.days = []);
  if (ds[ds.length - 1] !== dn) { ds.push(dn); if (ds.length > 14) ds.splice(0, ds.length - 14); }
  if (me.last === today) return;
  me.streak = me.last && me.last >= soPrevSchoolDay_(today, soHolidays_()) ? me.streak + 1 : 1;
  me.last = today;
}

// ---------- v2.28 百鍊之塔（P3 SPEC §5.3）；v2.29 國語・社會階（§13.4）----------
// 事件 ["t", 階, 層, 種子, 10 個選項字串, 用時秒, 快答提醒次數]；數學判對錯用 rules.mjs 的 towerScore（同一個種子重算題目）。
// v2.29 國社：["t", 階, 層, 種子, 10 個原始字母, 用時秒, 快答次數, 10 個 key]，用 towerScoreBank（題號＋原始字母，不靠種子）。
// 塔紀錄 so:tw:<座號> = {ch:[…], ma:[最高過層, 第 1 層最佳秒, …], so:[…]}；沒開放的層、格式不對、科目不對的事件不算（照樣吃掉 seq，不重送）。
function soTwKey_(seat) { return "so:tw:" + seat; }
function soIsTower_(ev) { return Array.isArray(ev) && ev[0] === "t"; }
// 國社題池：{層號:{key:正解字母}}（6 小時；超過 95KB 不快取）；讀不到題本或 index → null
function soTowerPool_(book, stair) {
  const cache = CacheService.getScriptCache(), ck = "so:tp:" + book;
  const hit = soJson_(cache.get(ck), null);
  if (hit) return hit;
  const idx = soFetchJson_("study-orbit/index.json"), data = soFetchJson_("study-orbit/" + book + ".json");
  if (!idx || !idx.books || !data || !data.questions) return null;
  const meta = idx.books.filter(function (b) { return b.code === book; })[0];
  if (!meta) return null;
  const map = towerAnsMap(towerPool(stair, data, meta.structure) || {}), s = JSON.stringify(map);
  if (s.length < 95000) cache.put(ck, s, 21600);
  return map;
}
function soTower_(tw, me, ev, today, subj, book) {
  const stair = String(ev[1]), floor = Math.floor(Number(ev[2])), seed = Number(ev[3]), picked = ev[4];
  const sec = Math.max(1, Math.min(3600, Math.round(Number(ev[5]) || 0)));
  if (!TOWER_STAIR_SUBJ.hasOwnProperty(stair) || TOWER_STAIR_SUBJ[stair] !== subj) return null; // 只收該階科目題本那一格
  let correct;
  if (stair === "ma") {
    if (!towerOpen("ma", tw[stair], floor)) return null;
    correct = towerScore(stair, floor, seed, Array.isArray(picked) ? picked.map(String) : null);
  } else {
    const pool = soTowerPool_(book, stair);
    if (!pool || !towerOpen(stair, tw[stair], floor, towerFloors(stair, pool))) return null;
    correct = towerScoreBank(pool, floor, Array.isArray(ev[7]) ? ev[7].map(String) : null, Array.isArray(picked) ? picked.map(String) : null);
  }
  if (correct < 0) return null;
  const r = towerResult(tw[stair], floor, correct, sec);
  tw[stair] = r.rec;
  me.wr = soWeekCnt_(me.wr, 3); me.wr[3]++; // 本週塔層次（過不過都算一次）
  soDoneTask_(me, "f"); soStudied_(me, today); // 塔的一層算「自選」；完成一層算有自學
  return { floor: floor, correct: correct, sec: sec, pass: r.pass, gold: r.gold };
}

// ---------- so_push ----------
function soPush_(props, body) {
  const auth = soAuth_(props, body.token);
  if (!auth) return { ok: false, relogin: true, error: "請重新登入" };
  const book = String(body.book || ""), dev = String(body.dev || ""), seq0 = Math.floor(Number(body.seq0));
  const ev = Array.isArray(body.ev) ? body.ev : [];
  if (!soBookOk_(book)) return { ok: false, error: "沒有這本題本" };
  if (!/^[A-Za-z0-9]{4,16}$/.test(dev) || !(seq0 >= 1) || ev.length > 200) return { ok: false, error: "上傳資料格式不對" };
  const ak = soAnswerKey_(book); // 讀不到 → 照收、標待判（§5.4）
  const today = today_(), seat = auth.seat, key = soCellKey_(book, seat);
  const lock = LockService.getScriptLock();
  const t0 = Date.now();
  if (!lock.tryLock(3000)) return SO_BUSY;
  const t1 = Date.now();
  let cell, me, tw = null, sumChanged = false, ended = [];
  try { // v2.23：鎖裡只有讀格子、讀 me、讀紀錄（有作答才讀）、一次寫入；排行摘要併進同一次寫入，觸發器檢查移到鎖外
    cell = soJson_(props.getProperty(key), null);
    if (!cell) return { ok: false, needPull: true, error: "請重新載入進度" };
    me = soMe_(props, seat, today);
    const last = (cell.ds[dev] || [0])[0];
    const fresh = ev.filter(function (e, i) { return seq0 + i > last; });
    const writes = {};
    let changed = false;
    if (fresh.length) {
      cell.ds[dev] = [Math.max(last, seq0 + ev.length - 1), Date.now()];
      const devs = Object.keys(cell.ds);
      if (devs.length > SO_MAX_DEV) { // 只記最近 5 台
        devs.sort(function (a, b) { return cell.ds[a][1] - cell.ds[b][1]; });
        devs.slice(0, devs.length - SO_MAX_DEV).forEach(function (d) { delete cell.ds[d]; });
      }
      const tws = fresh.filter(soIsTower_);
      if (tws.length) { // v2.28 塔事件；v2.29 起數學／國語／社會各收自己科目題本那一格送來的
        tw = soJson_(props.getProperty(soTwKey_(seat)), {});
        const subj = (soIndex_() || {})[book];
        tws.forEach(function (e) { soTower_(tw, me, e, today, subj, book); });
        writes[soTwKey_(seat)] = JSON.stringify(tw); writes["so:me:" + seat] = JSON.stringify(me);
      }
      cell.wait = (cell.wait || []).concat(fresh.filter(function (e) { return !soIsTower_(e); }));
      if (ak) {
        const r = soFold_(cell, book, cell.wait, ak, me, today);
        cell.wait = [];
        if (r.lines.length || r.rounds.length) writes["so:log:" + today + ":" + seat] = soLogAdd_(props, today, seat, r);
        writes["so:me:" + seat] = JSON.stringify(me);
        sumChanged = r.sumChanged; ended = r.ended;
      } else if (cell.wait.length > SO_MAX_WAIT) return SO_BUSY;
      changed = true;
    }
    // 換載具接續用的 mid：兩台都有時取 t 大的；這一包剛結算的關卡不接受舊 mid
    const mid = body.mid;
    if (mid && typeof mid === "object" && typeof mid.k === "string" && ended.indexOf(mid.k) < 0) {
      const m = decodeSave(cell.save);
      if (!m.mid || (Number(mid.t) || 0) > (Number(m.mid.t) || 0)) {
        m.mid = { k: mid.k, i: Number(mid.i) || 0, res: String(mid.res || "").slice(0, 7), q: (Array.isArray(mid.q) ? mid.q : []).slice(0, 14).map(String), t: Number(mid.t) || Date.now() };
        cell.save = encodeSave(m); changed = true;
      }
    }
    if (changed) {
      cell.ver++; cell.dirty = auth.test ? 0 : 1; cell.at = Date.now(); // 體驗座號不落地
      const s = JSON.stringify(cell);
      if (soBytes_(s) > SO_CELL_LIMIT) { soErr_(props, "格子過大 " + key); return { ok: false, error: "進度資料過大，請告訴老師" }; }
      writes[key] = s;
      if (sumChanged) writes[soSumKey_(book, seat)] = JSON.stringify(soSumRow_(cell));
      props.setProperties(writes);
    }
  } finally { lock.releaseLock(); }
  const t2 = Date.now();
  soEnsureTrigger_(props);
  const v = soMeView_(me, today);
  return { ok: true, ver: cell.ver, sum: soSumOf_(props, book, seat), today: v.today, streak: v.streak, days: v.days, tw: tw || soJson_(props.getProperty(soTwKey_(seat)), {}), wait: (cell.wait || []).length, lockWait: t1 - t0, lockMs: t2 - t1 };
}

// 自學紀錄暫存 so:log:<日期>:<座號> = {a:[未落地明細行], r:[未落地回合行], q, c, sec(當日累計), pid, dirty}
function soLogAdd_(props, date, seat, r) {
  const lg = soJson_(props.getProperty("so:log:" + date + ":" + seat), { a: [], r: [], q: 0, c: 0, sec: 0, pid: "", dirty: 0 });
  lg.a = lg.a.concat(r.lines); lg.r = lg.r.concat(r.rounds);
  lg.q += r.q; lg.c += r.c; lg.sec += r.sec; lg.dirty = soIsTest_(seat) ? 0 : 1; lg.at = Date.now();
  return JSON.stringify(lg);
}

// 落地觸發器：沒有就建一個（每分鐘）。快取 5 分鐘內不重查。
function soEnsureTrigger_(props) { // 不在上傳鎖裡呼叫；真的要查／建時才短暫拿鎖，避免兩個請求各建一個
  const cache = CacheService.getScriptCache();
  if (cache.get("so:trigok")) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return; // 下一次上傳再檢查
  try {
    const trig = soJson_(props.getProperty("so:trig"), null);
    const exists = trig && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === trig.id; });
    if (!exists) {
      const t = ScriptApp.newTrigger("soFlush").timeBased().everyMinutes(1).create();
      props.setProperty("so:trig", JSON.stringify({ id: t.getUniqueId(), lastWork: Date.now(), clean: "" }));
    }
    cache.put("so:trigok", "1", 300);
  } finally { lock.releaseLock(); }
}

// ---------- so_rank（§5.5）----------
function soRank_(props, body) {
  const auth = soAuth_(props, body.token);
  if (!auth) return { ok: false, relogin: true, error: "請重新登入" };
  const scope = String(body.scope || "all"), metric = String(body.metric || "stars");
  const keys = { stars: ["stars"], progress: ["completed", "stars"], weekly: ["weekly"] }[metric];
  if (!keys) return { ok: false, error: "沒有這種排行" };
  const cache = CacheService.getScriptCache();
  const ck = "so:rk:" + (auth.test ? "t" : "r") + ":" + scope + ":" + metric;
  let ranked = soJson_(cache.get(ck), null);
  if (!ranked) {
    const idx = soIndex_() || {};
    const books = Object.keys(idx).filter(function (b) { return scope === "all" || idx[b] === scope; });
    const ws = weekStart(Date.now()), agg = {};
    const all = props.getProperties(); // 一人一本一格（v2.23）：全部屬性讀一次，結果快取 60 秒
    Object.keys(all).forEach(function (key) {
      const m = /^so:sm:([^:]+):(\d+)$/.exec(key);
      if (!m || books.indexOf(m[1]) < 0) return;
      const seat = Number(m[2]), r = soJson_(all[key], null);
      if (!r || soIsTest_(seat) !== auth.test) return; // 測試座號不進正式排行（只和測試座號比）
      const a = agg[seat] || (agg[seat] = { seat: seat, stars: 0, completed: 0, weekly: 0 });
      a.stars += r[0]; a.completed += r[1]; if (r[3] === ws) a.weekly += r[2];
    });
    ranked = rank(Object.keys(agg).map(function (s) { return agg[s]; }), keys);
    cache.put(ck, JSON.stringify(ranked), 60);
  }
  const main = keys[0];
  const view = function (r) { return { seat: r.seat, rank: r.rank, value: r[main], stars: r.stars, completed: r.completed }; };
  const meRow = ranked.filter(function (r) { return r.seat === auth.seat; })[0] || null;
  return {
    ok: true, scope: scope, metric: metric,
    top: ranked.filter(function (r) { return r.rank <= 5; }).map(view), // 只回前 5 名（同分可能多於 5 列）＋本人
    me: meRow ? view(meRow) : null,
    catchUp: meRow ? starsToCatchUp(ranked, auth.seat, main) : null,
  };
}

// ---------- so_test_clear（只清暫存區；沙盒表由人送待刪區，不在這裡刪 Notion）----------
function soUsage_(props) {
  const all = props.getProperties();
  let total = 0, so = 0, n = 0;
  Object.keys(all).forEach(function (k) { const b = soBytes_(k) + soBytes_(all[k]); total += b; n++; if (k.indexOf("so:") === 0) so += b; });
  return { bytes: total, soBytes: so, keys: n };
}
function soRuns_(props) { // 落地每天累計執行時間 {日期:[毫秒, 次數]}（一般帳號觸發器每天合計上限 90 分鐘）
  const all = props.getProperties(), out = {};
  Object.keys(all).forEach(function (k) { if (k.indexOf("so:run:") === 0) out[k.slice(7)] = soJson_(all[k], null); });
  return out;
}
function soTestClear_(props, body) {
  const k = props.getProperty("SO_TEST_KEY");
  if (!k || String(body.testKey || "") !== k) return { ok: false, error: "測試金鑰不正確" };
  const before = soUsage_(props);
  if (body.dry) return { ok: true, dry: true, usage: before, err: soJson_(props.getProperty("so:err"), []), trig: soJson_(props.getProperty("so:trig"), null), run: soRuns_(props) };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return SO_BUSY;
  let removed = 0;
  try {
    const all = props.getProperties();
    Object.keys(all).forEach(function (key) {
      const m = /^so:(?:s:[^:]+|log:[^:]+|me|tw|sm:[^:]+):(\d+)$/.exec(key);
      if (m && soIsTest_(Number(m[1]))) { props.deleteProperty(key); removed++; }
      if (key.indexOf("so:sum:") === 0) {
        const sum = soJson_(all[key], {}); let hit = false;
        Object.keys(sum).forEach(function (s) { if (soIsTest_(Number(s))) { delete sum[s]; hit = true; } });
        if (hit) props.setProperty(key, JSON.stringify(sum));
      }
    });
  } finally { lock.releaseLock(); }
  return { ok: true, removed: removed, before: before, after: soUsage_(props) };
}

// ---------- 落地（時間觸發器每分鐘，§6.2）----------
// Notion 呼叫：兩次開始至少隔 0.4 秒（≤2.5 筆／秒；v2.23 前是每次先睡 0.5 秒＋連線時間，約 1 筆／秒）；
// 遇 429 照 Retry-After 等（最多 60 秒）再試，最多 3 次
const SO_NOTION_GAP = 400;
let soLastCall_ = 0;
function soNotion_(props, token, path, method, payload) {
  for (let i = 0; i < 3; i++) {
    const gap = SO_NOTION_GAP - (Date.now() - soLastCall_);
    if (gap > 0) Utilities.sleep(gap);
    soLastCall_ = Date.now();
    const opts = { method: method, headers: { Authorization: "Bearer " + token, "Notion-Version": NOTION_VERSION_DS, "Content-Type": "application/json" }, muteHttpExceptions: true };
    if (payload) opts.payload = JSON.stringify(payload);
    const res = UrlFetchApp.fetch("https://api.notion.com/v1/" + path, opts);
    const code = res.getResponseCode();
    if (code === 429) {
      soErr_(props, "429 " + path);
      const h = (res.getHeaders && res.getHeaders()) || {};
      Utilities.sleep(Math.min(60, Number(h["Retry-After"] || h["retry-after"]) || 5) * 1000);
      continue;
    }
    let data = {}; try { data = JSON.parse(res.getContentText()); } catch (e) {}
    return { code: code, data: data };
  }
  return { code: 429, data: {} };
}
function soBookPage_(props, token, book) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get("so:bookpg:" + book);
  if (hit) return hit;
  const res = queryDS_(token, DS_SO_BOOK, { filter: { property: "代碼", title: { equals: book } }, page_size: 1 });
  const pg = res.code === 200 ? (res.data.results || [])[0] : null;
  if (!pg) return "";
  cache.put("so:bookpg:" + book, pg.id, 21600);
  return pg.id;
}
// 找既有列（防重複鍵＝標題）；沒有回 ""；查詢失敗回 null
function soFindRow_(props, token, ds, title) {
  const res = soNotion_(props, token, "data_sources/" + ds + "/query", "post", { filter: { property: "標題", title: { equals: title } }, page_size: 1 });
  if (res.code !== 200) return null;
  const pg = (res.data.results || [])[0];
  return pg ? pg.id : "";
}

function soWriteProg_(props, token, book, seat, cell) {
  const test = soIsTest_(seat), ds = test ? DS_SO_PROG_SIM : DS_SO_PROG;
  const t = totals(decodeSave(cell.save).lv), wk = cell.wk || { weekly: 0, since: "" };
  const ws = weekStart(Date.now());
  const p = {
    "存檔": { rich_text: soChunks_(cell.save) },
    "存檔版本": { number: cell.ver },
    "星數": { number: t.stars },
    "完成關數": { number: t.completed },
    "本週星數": { number: wk.since === ws ? wk.weekly : 0 },
    "本週起算日": { date: { start: ws } },
    "最後同步時間": { date: { start: nowIso_() } },
  };
  { // v2.28 百鍊塔紀錄（JSON 字串）；v2.29 起各科那一列只寫自己那一階：數學 {ma}、國語 {ch}、社會 {so}；v2.31 校本 {xb}
    const st = { 數學: "ma", 國語: "ch", 社會: "so", 校本: "xb" }[(soIndex_() || {})[book]];
    const tw = st ? soJson_(props.getProperty(soTwKey_(seat)), null) : null;
    if (tw && tw[st]) { const one = {}; one[st] = tw[st]; p["百鍊塔"] = { rich_text: soChunks_(JSON.stringify(one)) }; }
  }
  let pid = cell.pid;
  if (!pid) {
    const today = today_(), year = soYearOf_(today), title = year + "｜" + book + "｜" + soPad_(seat);
    const found = soFindRow_(props, token, ds, title);
    if (found === null) return null;
    pid = found;
    if (!pid) {
      p["標題"] = { title: [{ text: { content: title } }] };
      p["學年"] = { select: { name: year } };
      p["座號"] = { number: seat };
      const bp = soBookPage_(props, token, book);
      if (bp) p["題本"] = { relation: [{ id: bp }] };
      if (!test) {
        const r = soRoster_(props, false);
        if (!r || !r[seat]) { soErr_(props, "名冊找不到座號 " + seat); return null; }
        p["學生"] = { relation: [{ id: r[seat][0] }] };
      }
      const res = soNotion_(props, token, "pages", "post", { parent: { type: "data_source_id", data_source_id: ds }, properties: p });
      if (res.code !== 200) { soErr_(props, "自學進度建列 " + res.code + " " + book + ":" + seat); return null; }
      return res.data.id;
    }
  }
  const res = soNotion_(props, token, "pages/" + pid, "patch", { properties: p });
  if (res.code !== 200) { soErr_(props, "自學進度寫入 " + res.code + " " + book + ":" + seat); return null; }
  return pid;
}

function soWriteLog_(props, token, date, seat, lg) {
  const test = soIsTest_(seat), ds = test ? DS_SO_LOG_SIM : DS_SO_LOG;
  const title = date + "｜" + soPad_(seat);
  let pid = lg.pid, oldA = "", oldR = "";
  if (!pid) { const f = soFindRow_(props, token, ds, title); if (f === null) return null; pid = f; }
  if (pid) { // 既有列：讀回已落地的內容再接上新行（暫存區只留還沒落地的行）
    const g = soNotion_(props, token, "pages/" + pid, "get", null);
    if (g.code !== 200) { soErr_(props, "自學紀錄讀回 " + g.code + " " + title); return null; }
    oldA = plain_(g.data.properties["作答明細"]); oldR = plain_(g.data.properties["回合摘要"]);
  }
  // 上一輪寫進 Notion 後沒能回寫暫存區（鎖拿不到）時，這些行已經在 Notion 尾端 → 不再接一次
  const join = function (old, add) {
    if (!add.length) return old;
    const s = add.join("\n");
    if (old && (old === s || old.slice(-(s.length + 1)) === "\n" + s)) return old;
    return (old ? old + "\n" : "") + s;
  };
  const allA = join(oldA, lg.a), n = soLogCount_(allA);
  const p = {
    "作答明細": { rich_text: soChunks_(allA) },
    "回合摘要": { rich_text: soChunks_(join(oldR, lg.r)) },
    // v2.24：由整份作答明細重算（暫存格的 q／c／sec 是「這一格存在期間」的累計，格子被逐出後會從 0 起算）
    "題數": { number: n.q }, "答對數": { number: n.c },
    "用時分": { number: Math.floor(n.sec / 60 + 0.5) }, // 四捨五入（不用銀行家捨入）
  };
  if (!pid) {
    p["標題"] = { title: [{ text: { content: title } }] };
    p["學年"] = { select: { name: soYearOf_(date) } };
    p["日期"] = { date: { start: date } };
    p["座號"] = { number: seat };
    if (!test) {
      const r = soRoster_(props, false);
      if (!r || !r[seat]) { soErr_(props, "名冊找不到座號 " + seat); return null; }
      p["學生"] = { relation: [{ id: r[seat][0] }] };
    }
    const res = soNotion_(props, token, "pages", "post", { parent: { type: "data_source_id", data_source_id: ds }, properties: p });
    if (res.code !== 200) { soErr_(props, "自學紀錄建列 " + res.code + " " + title); return null; }
    return res.data.id;
  }
  const res = soNotion_(props, token, "pages/" + pid, "patch", { properties: p });
  if (res.code !== 200) { soErr_(props, "自學紀錄寫入 " + res.code + " " + title); return null; }
  return pid;
}

// 作答明細一行一題：<本>-<關>#<格>,<題目ID>,<選項>,<對1錯0>,<提示>,<秒>,<第幾次>（soFold_ 產生；卡冊行格＝0）
function soLogCount_(text) {
  const out = { q: 0, c: 0, sec: 0 };
  (text ? text.split("\n") : []).forEach(function (ln) {
    const f = ln.split(","), n = f.length; // 從尾端取欄位：選項裡就算有逗號也不會錯位
    if (n < 7 || f[0].indexOf("#") < 0) return;
    out.q++; if (f[n - 4] === "1") out.c++; out.sec += Number(f[n - 2]) || 0;
  });
  return out;
}

// 寫完後在鎖裡回寫格子：版本沒變才清 dirty（期間又被改過就留到下一輪）
function soMark_(props, key, fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) { soErr_(props, "落地回寫拿不到鎖 " + key); return; } // 背景工作，可以多等
  try { const v = soJson_(props.getProperty(key), null); if (v) { fn(v); props.setProperty(key, JSON.stringify(v)); } }
  finally { lock.releaseLock(); }
}

// v2.23：每一格（進度＝一人一本、紀錄＝一人一天）有變動就最多每 5 分鐘落地一次，最久沒落地的先寫。
// 原本進度每分鐘寫、紀錄每 5 分鐘一起寫；54 台壓力測試觸發器幾乎每分鐘跑滿（P2 SPEC §15 第 5 步第 1 輪）。
const SO_LAND_MS = 5 * 60e3;
const SO_FLUSH_BUDGET = 45e3;
function soFlush() {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  if (cache.get("so:flushing")) return; // 上一輪還在跑
  cache.put("so:flushing", "1", 55);
  const t0 = Date.now();
  try {
    const token = props.getProperty("NOTION_TOKEN");
    const trig = soJson_(props.getProperty("so:trig"), { id: "", lastWork: Date.now(), clean: "" });
    const all = props.getProperties(), due = [];
    Object.keys(all).forEach(function (key) {
      const m = /^so:(s|log):([^:]+):(\d+)$/.exec(key);
      if (!m) return;
      const v = soJson_(all[key], null);
      if (!v || !v.dirty || Date.now() - (v.lt || 0) < SO_LAND_MS) return;
      due.push({ key: key, kind: m[1], a: m[2], seat: Number(m[3]), v: v });
    });
    Object.keys(all).forEach(function (key) { // v2.34 加強練習紀錄
      const m = /^pr:([^:]+):(\d+)$/.exec(key), v = m && soJson_(all[key], null);
      if (v && v.dirty && Date.now() - (v.lt || 0) >= SO_LAND_MS) due.push({ key: key, kind: "pr", a: m[1], seat: Number(m[2]), v: v });
    });
    due.sort(function (x, y) { return (x.v.lt || 0) - (y.v.lt || 0); });
    let work = 0;
    due.forEach(function (d) {
      if (!token || Date.now() - t0 > SO_FLUSH_BUDGET) return;
      work++;
      if (d.kind === "pr") prLand_(props, token, d.key, d.a, d.seat, d.v);
      else if (d.kind === "s") soLandProg_(props, token, d.key, d.a, d.seat, d.v);
      else soLandLog_(props, token, d.key, d.a, d.seat, d.v);
    });
    if (work) trig.lastWork = Date.now();
    soHousekeep_(props, trig);
    // 觸發器啟停：連續 10 分鐘沒工作、或過了 17:00 且全部落地完 → 刪掉自己（下次 so_push 會再建）
    const left = soPending_(props);
    const idle = !work && Date.now() - (trig.lastWork || 0) >= 10 * 60e3;
    if ((idle && !left) || (soHour_() >= 17 && !left)) soStopTrigger_(props);
    else props.setProperty("so:trig", JSON.stringify(trig));
  } catch (e) {
    soErr_(props, "落地失敗 " + e.message);
  } finally {
    try { soRunAdd_(props, Date.now() - t0); } catch (e) {}
    cache.remove("so:flushing");
  }
}
// 自學進度一格落地（待判事件先判）
function soLandProg_(props, token, key, book, seat, cell) {
  if (cell.wait && cell.wait.length) { // 待判事件：答案鍵讀得到才判
    const ak = soAnswerKey_(book);
    if (!ak) return;
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(3000)) return;
    try {
      cell = soJson_(props.getProperty(key), null);
      const today = today_(), me = soMe_(props, seat, today);
      const r = soFold_(cell, book, cell.wait, ak, me, today);
      cell.wait = []; cell.ver++;
      const w = {}; w[key] = JSON.stringify(cell); w["so:me:" + seat] = JSON.stringify(me);
      if (r.lines.length || r.rounds.length) w["so:log:" + today + ":" + seat] = soLogAdd_(props, today, seat, r);
      w[soSumKey_(book, seat)] = JSON.stringify(soSumRow_(cell));
      props.setProperties(w);
    } finally { lock.releaseLock(); }
  }
  const pid = soWriteProg_(props, token, book, seat, cell);
  if (!pid) return;
  const ver = cell.ver, now = Date.now();
  soMark_(props, key, function (v) { v.pid = pid; v.lt = now; if (v.ver === ver) v.dirty = 0; });
}
// 自學紀錄一格落地：寫完把已落地的行從暫存區拿掉
function soLandLog_(props, token, key, date, seat, lg) {
  const pid = soWriteLog_(props, token, date, seat, lg);
  if (!pid) return;
  const nA = lg.a.length, nR = lg.r.length, now = Date.now();
  soMark_(props, key, function (v) { v.pid = pid; v.lt = now; v.a = v.a.slice(nA); v.r = v.r.slice(nR); v.dirty = v.a.length || v.r.length ? 1 : 0; });
}
// 落地每天累計執行時間（壓力測試 ⑥ 與日後健檢讀這格；so_test_clear dry 回 run）
function soRunAdd_(props, ms) {
  const key = "so:run:" + today_(), r = soJson_(props.getProperty(key), [0, 0]);
  props.setProperty(key, JSON.stringify([r[0] + ms, r[1] + 1]));
}
function soPending_(props) {
  const all = props.getProperties();
  return Object.keys(all).some(function (k) { return (k.indexOf("so:s:") === 0 || k.indexOf("so:log:") === 0 || k.indexOf("pr:") === 0) && (soJson_(all[k], {}).dirty === 1); });
}
function soStopTrigger_(props) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "soFlush") ScriptApp.deleteTrigger(t); });
  props.deleteProperty("so:trig");
  CacheService.getScriptCache().remove("so:trigok");
}
// 總量護欄＋每天清一次：已落地且最久沒動的格先刪（下次 so_pull 從 Notion 讀回）
function soHousekeep_(props, trig) {
  const today = today_();
  let all = props.getProperties();
  const victims = function () {
    return Object.keys(all).filter(function (k) { return k.indexOf("so:s:") === 0 || k.indexOf("so:log:") === 0 || k.indexOf("pr:") === 0; })
      .map(function (k) { const v = soJson_(all[k], {}); return { k: k, at: v.at || 0, dirty: v.dirty, rr: !!v.rr, log: k.indexOf("so:log:") === 0, date: k.split(":")[2] }; })
      .filter(function (v) { return !v.dirty && !v.rr; });
  };
  if (trig.clean !== today) { // 14 天沒動的格、昨天以前已落地的紀錄格
    victims().forEach(function (v) {
      if ((v.log && v.date < today) || Date.now() - v.at > SO_IDLE_DAYS * 864e5) props.deleteProperty(v.k);
    });
    Object.keys(all).forEach(function (k) { // 落地耗時紀錄留 14 天；v2.22 的整本排行摘要格（so:sum:）已改一人一格
      if ((k.indexOf("so:run:") === 0 && soDayDiff_(k.slice(7), today) > SO_IDLE_DAYS) || k.indexOf("so:sum:") === 0) props.deleteProperty(k);
    });
    trig.clean = today;
    all = props.getProperties();
  }
  let total = soUsage_(props).bytes;
  if (total <= SO_GUARD_HIGH) return;
  const list = victims().sort(function (a, b) { return a.at - b.at; });
  for (let i = 0; i < list.length && total > SO_GUARD_LOW; i++) {
    total -= soBytes_(list[i].k) + soBytes_(all[list[i].k]);
    props.deleteProperty(list[i].k);
  }
  soErr_(props, "暫存區超過 400KB，已逐出到 " + Math.round(total / 1024) + "KB");
}

// ---------- ✏️ 學習報告線上加強練習 pr_*（v2.34）----------
// 一格＝一人一份相似卷 pr:<卷id>:<座號> = {n:總格數, c:{格:[這次對, 真的會, 日序]}, pos:整份練習做到第幾題, at, w:[[觀念,考卷率,練習率,格數,狀態]], dirty, lt, pid}
// 對答在學生載具上做（題目與答案在加密報告裡），這裡只存結果；同一格以日期新的為準，同一天以後送來的為準。
const DS_PRAC = "43fb1f9d-7e45-81da-98e9-000bb892fb25"; // ✏️ 加強練習紀錄
const PR_EX = /^\d{3}[上下]-(國語|數學|社會)-[A-Za-z0-9_-]{1,24}$/;
const PR_MAX_EX = 40; // 一位學生暫存區最多幾份卷
function prRoute_(props, body) {
  if (body.action === "pr_health") return prHealth_(props);
  if (props.getProperty("PR_PAUSED") === "1") return { ok: false, paused: true, error: "線上加強練習的紀錄暫停中" };
  if (body.action === "pr_pull") return prPull_(props, body);
  if (body.action === "pr_push") return prPush_(props, body);
  return { ok: false, error: "未知的動作：" + body.action };
}
function prDay_() { return Math.floor((Date.now() + 288e5) / 864e5); } // 臺灣日期的日序，和 practice.js today() 同一算法
function prKey_(ex, seat) { return "pr:" + ex + ":" + seat; }
// 免口令、只回狀態：部署後確認代理讀得到資料庫（1 分鐘內只查一次）
function prHealth_(props) {
  const cache = CacheService.getScriptCache(), hit = cache.get("pr:health");
  if (hit) return JSON.parse(hit);
  const token = props.getProperty("NOTION_TOKEN");
  const res = token ? queryDS_(token, DS_PRAC, { page_size: 1 }) : { code: 0 };
  const out = { ok: true, version: PROXY_VERSION, db: res.code === 200, code: res.code, paused: props.getProperty("PR_PAUSED") === "1" };
  cache.put("pr:health", JSON.stringify(out), 60);
  return out;
}
// 從 Notion 讀回這位學生本學年的紀錄 {卷id: 格子}；讀不到回 null。同一卷有兩列時取格數多的
function prLoad_(props, seat) {
  const token = props.getProperty("NOTION_TOKEN");
  if (!token) return null;
  let res = null;
  for (let i = 0; i < 3; i++) {
    res = queryDS_(token, DS_PRAC, { filter: { and: [{ property: "座號", number: { equals: seat } }, { property: "學年", select: { equals: soYearOf_(today_()) } }] }, page_size: 100 });
    if (res.code !== 429) break;
    Utilities.sleep(1000 + Math.floor(Math.random() * 1500));
  }
  if (!res || res.code !== 200) return null;
  const out = {};
  (res.data.results || []).forEach(function (pg) {
    const p = pg.properties || {}, ex = plain_(p["標題"]).split("｜")[1] || "", s = soJson_(plain_(p["存檔"]), null);
    if (!PR_EX.test(ex) || !s || !s.n) return;
    if (out[ex] && Object.keys(out[ex].c).length >= Object.keys(s.c || {}).length) return;
    out[ex] = { n: s.n, c: s.c || {}, pos: s.pos || 0, at: s.at || 0, w: s.w || [], dirty: 0, lt: 0, pid: pg.id };
  });
  return out;
}
function prPull_(props, body) {
  const seat = Math.floor(Number(body.seat)), code = String(body.code || "").trim();
  if (!(seat >= 1 && seat <= 99) || !code) return SO_BAD_LOGIN;
  if (overLimit_("pr_pull_" + seat, 15)) return { ok: false, error: "嘗試太多次，請等一分鐘再試" };
  const secret = soSecret_(props), fp = soFp_(code, secret);
  let r = soRoster_(props, false);
  if (!r) return SO_BUSY;
  if (!r[seat] || r[seat][1] !== fp) { r = soRoster_(props, true); if (!r) return SO_BUSY; if (!r[seat] || r[seat][1] !== fp) return SO_BAD_LOGIN; }
  const recs = prLoad_(props, seat);
  if (!recs) return SO_BUSY; // 讀不到舊紀錄就不發憑證，避免新紀錄蓋掉舊的
  const all = props.getProperties(), tail = ":" + seat;
  Object.keys(all).forEach(function (k) { // 暫存區比 Notion 新
    if (k.indexOf("pr:") !== 0 || k.slice(-tail.length) !== tail) return;
    const v = soJson_(all[k], null);
    if (v) recs[k.split(":")[1]] = v;
  });
  const out = {};
  Object.keys(recs).forEach(function (ex) { const v = recs[ex]; out[ex] = { n: v.n, c: v.c, pos: v.pos, at: v.at }; });
  const head = seat + "." + soDayNo_() + "." + fp;
  return { ok: true, token: head + "." + soSign_(head, secret), recs: out };
}
function prPush_(props, body) {
  const auth = soAuth_(props, body.token);
  if (!auth || auth.test) return { ok: false, relogin: true, error: "請重新登入" };
  const ex = String(body.ex || ""), n = Math.floor(Number(body.n)), c = body.c && typeof body.c === "object" ? body.c : {}, seat = auth.seat;
  const idx = Object.keys(c);
  if (!PR_EX.test(ex) || !(n >= 1 && n <= 200) || idx.length > n) return { ok: false, error: "上傳資料格式不對" };
  const day = prDay_(), clean = {};
  for (let k = 0; k < idx.length; k++) {
    const i = Number(idx[k]), v = c[idx[k]];
    if (!Number.isInteger(i) || i < 0 || i >= n || !Array.isArray(v) || !Number.isInteger(v[2]) || v[2] < 20000) return { ok: false, error: "上傳資料格式不對" };
    clean[i] = [v[0] ? 1 : 0, v[0] && v[1] ? 1 : 0, Math.min(v[2], day)];
  }
  const w = (Array.isArray(body.w) ? body.w : []).slice(0, 20).map(function (x) { return [String(x[0] || "").slice(0, 40), Number(x[1]) || 0, Number(x[2]) || 0, Number(x[3]) || 0, String(x[4] || "").slice(0, 20)]; });
  const key = prKey_(ex, seat);
  let old = null;
  if (!props.getProperty(key)) { // 暫存區沒有：先看 Notion 有沒有舊紀錄
    const rs = prLoad_(props, seat);
    if (!rs) return SO_BUSY;
    old = rs[ex] || null;
    const tail = ":" + seat;
    if (Object.keys(props.getProperties()).filter(function (k) { return k.indexOf("pr:") === 0 && k.slice(-tail.length) === tail; }).length >= PR_MAX_EX) return { ok: false, error: "練習的卷太多，請告訴老師" };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return SO_BUSY;
  try {
    let v = soJson_(props.getProperty(key), null) || old || { n: n, c: {}, pos: 0, at: 0, w: [], lt: 0, pid: "" };
    if (v.n !== n) v = { n: n, c: {}, pos: 0, at: 0, w: [], lt: 0, pid: v.pid }; // 相似題改過格數：重新開始
    Object.keys(clean).forEach(function (i) { if (!v.c[i] || clean[i][2] >= v.c[i][2]) v.c[i] = clean[i]; });
    const at = Math.min(Number(body.at) || 0, Date.now());
    if (at >= (v.at || 0)) { v.pos = Math.max(0, Math.min(n, Math.floor(Number(body.pos)) || 0)); v.at = at; v.w = w; }
    v.dirty = 1;
    const s = JSON.stringify(v);
    if (soBytes_(s) > SO_CELL_LIMIT) { soErr_(props, "加強練習格子過大 " + key); return { ok: false, error: "紀錄過大，請告訴老師" }; }
    props.setProperty(key, s);
  } finally { lock.releaseLock(); }
  soEnsureTrigger_(props);
  return { ok: true };
}
function prLand_(props, token, key, ex, seat, v) {
  const cells = Object.keys(v.c), w = v.w || [], subj = ex.split("-")[1], year = soYearOf_(today_());
  const save = JSON.stringify({ n: v.n, c: v.c, pos: v.pos, at: v.at, w: w });
  const p = {
    "弱點數": { number: w.length },
    "已解決": { number: w.filter(function (x) { return x[4] === "已解決"; }).length },
    "弱點狀況": { rich_text: soChunks_(w.map(function (x) { return x[0] + "：考卷 " + x[1] + "%" + (x[3] ? " → 練習 " + x[2] + "%（" + x[3] + " 格）" : "") + "，" + x[4]; }).join("\n")) },
    "做過格數": { number: cells.length }, "總格數": { number: v.n },
    "真的會格數": { number: cells.filter(function (i) { return v.c[i][1]; }).length },
    "最後練習": { date: { start: Utilities.formatDate(new Date(v.at || Date.now()), "Asia/Taipei", "yyyy-MM-dd'T'HH:mm:ss+08:00") } },
    "存檔": { rich_text: soChunks_(save) },
  };
  let pid = v.pid;
  if (!pid) {
    const title = year + "｜" + ex + "｜" + soPad_(seat);
    pid = soFindRow_(props, token, DS_PRAC, title);
    if (pid === null) return;
    if (!pid) {
      const r = soRoster_(props, false);
      if (!r || !r[seat]) { soErr_(props, "加強練習：名冊找不到座號 " + seat); return; }
      p["標題"] = { title: [{ text: { content: title } }] };
      p["學年"] = { select: { name: year } }; p["座號"] = { number: seat }; p["科目"] = { select: { name: subj } };
      p["考卷"] = { rich_text: [{ text: { content: ex.replace(/^[^-]+-/, "") } }] };
      p["學生"] = { relation: [{ id: r[seat][0] }] };
    }
  }
  const res = pid ? soNotion_(props, token, "pages/" + pid, "patch", { properties: p })
    : soNotion_(props, token, "pages", "post", { parent: { type: "data_source_id", data_source_id: DS_PRAC }, properties: p });
  if (res.code !== 200) { soErr_(props, "加強練習寫入 " + res.code + " " + key); return; }
  const id = pid || res.data.id, now = Date.now();
  soMark_(props, key, function (x) { x.pid = id; x.lt = now; if (JSON.stringify({ n: x.n, c: x.c, pos: x.pos, at: x.at, w: x.w || [] }) === save) x.dirty = 0; });
}

// ---------- 🌌 教師專區・自學星圖 orbit_*（v2.27，P3 SPEC §4）----------
// 驗教師口令之後才走到這裡。資料＝指令碼屬性暫存區（so:s:*、so:me:*）一次讀完；暫存區沒有的學生，該本題本一次查 Notion 自學進度補齊（唯讀、不寫回暫存區）。
// 彙整規則在下方「classview.mjs（自動產生）」區塊（KPI、熱圖、盲點、這週需要您看的事），這裡只備料。回覆只有座號與數字。
function orbitBooks_() { // 班網 index.json：[{code, subject, structure:{islands:[{id,name,levels:[{code,name,tower?}]}]}}]（6 小時快取）
  // v2.31：levels 留 tower（社會、校本塔的層名要用；之前去掉了，教師專區社會階層名是空的）；快取鍵換 orbit:idx2，舊快取不沿用
  const cache = CacheService.getScriptCache();
  const hit = soJson_(cache.get("orbit:idx2"), null);
  if (hit) return hit;
  const data = soFetchJson_("study-orbit/index.json");
  if (!data || !data.books) return null;
  const books = data.books.map(function (b) {
    return { code: b.code, subject: b.subject, structure: { islands: (((b.structure || {}).islands) || []).map(function (i) {
      return { id: i.id, name: i.name, levels: (i.levels || []).map(function (l) { const o = { code: l.code, name: l.name }; if (Number(l.tower) >= 1) o.tower = Number(l.tower); return o; }) };
    }) } };
  });
  const s = JSON.stringify(books);
  if (s.length < 95000) cache.put("orbit:idx2", s, 21600);
  return books;
}
// 一本題本全班的 Notion 自學進度（標題「學年｜題本｜座號」）→ {座號: 存檔字串}；查詢失敗回 null
function orbitProg_(token, book, year) {
  const head = year + "｜" + book + "｜";
  const rows = queryAllDS_(token, DS_SO_PROG, { filter: { property: "標題", title: { contains: head } } });
  if (!rows) return null;
  const out = {};
  rows.forEach(function (pg) {
    const p = pg.properties || {}, seat = Number((p["座號"] || {}).number);
    if (Number.isInteger(seat) && plain_(p["標題"]).indexOf(head) === 0 && !(seat in out)) out[seat] = plain_(p["存檔"]) || null;
  });
  return out;
}
// 備料：{books, saves:{題本:{座號:存檔}}, mes:{座號:{days,cw,wr,streak}}, today, miss:[Notion 讀不到的題本]}
function orbitData_(props, seats) {
  const books = orbitBooks_();
  if (!books) return { error: "讀不到班網題本清單，請稍後再試" };
  const all = props.getProperties(), today = today_(), year = soYearOf_(today), token = props.getProperty("NOTION_TOKEN");
  const saves = {}, mes = {}, tws = {}, miss = [];
  books.forEach(function (b) {
    const m = saves[b.code] = {};
    let lack = false;
    seats.forEach(function (s) { const c = soJson_(all[soCellKey_(b.code, s)], null); if (c) m[s] = c.save; else lack = true; });
    if (!lack) return;
    const rows = token ? orbitProg_(token, b.code, year) : null;
    if (!rows) { miss.push(b.code); return; }
    seats.forEach(function (s) { if (!(s in m) && rows[s]) m[s] = rows[s]; });
  });
  seats.forEach(function (s) {
    const me = soJson_(all["so:me:" + s], null);
    mes[s] = me ? { days: me.days || [], cw: me.cw, wr: me.wr, streak: soStreakNow_(me, today) } : {};
    const tw = soJson_(all[soTwKey_(s)], null); if (tw) tws[s] = tw; // v2.28 百鍊塔
  });
  return { books: books, saves: saves, mes: mes, tws: tws, today: today, miss: miss };
}
function orbitSeats_(props) { // 在學座號（名冊；體驗座號 9xx 不在名冊裡）
  const r = soRoster_(props, false);
  return r ? Object.keys(r).map(Number).filter(function (s) { return !soIsTest_(s); }) : null;
}
function orbitClass_(props) {
  const cache = CacheService.getScriptCache();
  const hit = soJson_(cache.get("orbit:class"), null);
  if (hit) return hit;
  const seats = orbitSeats_(props);
  if (!seats) return { ok: false, error: "讀不到學生名冊，請稍後再試" };
  const d = orbitData_(props, seats);
  if (d.error) return { ok: false, error: d.error };
  const out = classView({ books: d.books, seats: seats, saves: d.saves, mes: d.mes, tws: d.tws, today: d.today });
  out.missing = d.miss; out.at = nowIso_();
  const s = JSON.stringify(out);
  if (s.length < 95000) cache.put("orbit:class", s, 60);
  return out;
}
function orbitStudent_(props, body) {
  const seat = Math.floor(Number(body.seat));
  const seats = orbitSeats_(props);
  if (!seats) return { ok: false, error: "讀不到學生名冊，請稍後再試" };
  if (seats.indexOf(seat) < 0) return { ok: false, error: "名冊裡沒有這個座號" };
  const cache = CacheService.getScriptCache(), ck = "orbit:stu:" + seat;
  const hit = soJson_(cache.get(ck), null);
  if (hit) return hit;
  const d = orbitData_(props, [seat]);
  if (d.error) return { ok: false, error: d.error };
  const sv = {};
  d.books.forEach(function (b) { sv[b.code] = d.saves[b.code][seat]; });
  const out = studentView({ books: d.books, seat: seat, saves: sv, me: d.mes[seat], tw: d.tws[seat], today: d.today });
  out.missing = d.miss; out.at = nowIso_();
  cache.put(ck, JSON.stringify(out), 60);
  return out;
}

// ===== BEGIN rules.mjs（自動產生）=====
// 來源：scripts/classos/study-orbit/rules.mjs（自動複製，勿手改；改正本後跑 node scripts/build-so-proxy.mjs）
// 自學星圖闖關規則（規格正本：ClassOS_v3.5_藍圖/SPEC_自學星圖_P1資料模型.md §5.1–5.3）
// 全部是純函式；P2 前台與代理共用這一支，不各自重寫（U83）。

/**
 * §5.1 一格的燈。
 * @param {{first:boolean, hinted:boolean, retry?:boolean|null, fast?:boolean}} a
 *   first＝第一次是否答對；hinted＝第一次是否用過提示（1–3 層都算）；
 *   retry＝第一次答錯後再挑戰是否答對（沒再挑戰為 null）；
 *   fast＝第一次作答秒數 <2（P2 SPEC §1 第 6 項：太快答對只給銀燈，和用了提示一樣）
 * @returns {{light:"gold"|"silver"|"dark", streak:"+1"|"keep"|"reset", card:null|"待複習"|"已克服"}}
 */
const FAST_SEC = 2; // 第一次作答 <2 秒＝作答過快
const isFast = (sec) => Number.isFinite(Number(sec)) && Number(sec) < FAST_SEC;
function slotLight({ first, hinted, retry = null, fast = false }) {
  if (first) return hinted || fast
    ? { light: "silver", streak: "keep", card: null }
    : { light: "gold", streak: "+1", card: null };
  if (retry === true) return { light: "silver", streak: "keep", card: "已克服" }; // 再挑戰用不用提示都是銀燈
  return { light: "dark", streak: "reset", card: "待複習" };
}

/** 套用連對變化 */
function nextStreak(streak, change) {
  return change === "+1" ? streak + 1 : change === "reset" ? 0 : streak;
}

/** §5.2 星等：由上往下，先符合先算 */
function stars(gold, silver) {
  const lit = gold + silver;
  if (lit === 7 && gold >= 6) return 3;
  if (lit >= 5) return 2;
  if (lit >= 3) return 1;
  return 0;
}
const allGold = (gold) => gold === 7; // 全對＝七盞都是金燈（≠3 星）
const passed = (gold, silver) => stars(gold, silver) >= 1;

/**
 * 一回合結束後更新該關紀錄（存檔 lv：[最高星等, 曾經七盞全金, 挑戰次數]）
 * @returns {{record:[number,0|1,number], gained:number}} gained＝刷新紀錄多出來的星（加進本週星數）
 */
function applyRound(record, gold, silver) {
  const [best, everGold, tries] = record ?? [0, 0, 0];
  const s = stars(gold, silver);
  const newBest = Math.max(best, s);
  return {
    record: [newBest, everGold || allGold(gold) ? 1 : 0, tries + 1],
    gained: newBest - best,
  };
}

/* ---------- P3 §1：島心試煉與寶箱（第②步） ----------
   island＝{id, levels:[{code, name}]}（code 可以是完整代碼或省略題本的短鍵，回傳同一種）；lv＝存檔的關卡紀錄 */
const CORE_RE = /評量複習$/;
/** 島心：名稱以「評量複習」結尾的那一關（國語）；沒有就是虛擬島心 <島>-0（數學、社會，從各關題池抽題） */
function islandCore(island) {
  const lvs = (island && island.levels) || [];
  const i = lvs.findIndex((l) => CORE_RE.test(String(l.name || "")));
  if (i >= 0) return { key: lvs[i].code, levels: lvs.filter((_, k) => k !== i).map((l) => l.code), virtual: false };
  const all = lvs.map((l) => l.code);
  return { key: (all.length ? all[0].replace(/-[^-]+$/, "") : String(island && island.id)) + "-0", levels: all, virtual: true };
}
/** 島心開放前還差幾關（各關最高星等 ≥1 才算過） */
function coreLeft(island, lv) {
  return islandCore(island).levels.filter((k) => !(((lv || {})[k] || [0])[0] >= 1)).length;
}
/** 島心開放＝其餘每一關都 ≥1 星；島心已經有紀錄的照樣開（不倒退） */
function coreOpen(island, lv) {
  const c = islandCore(island);
  if ((lv || {})[c.key]) return true;
  return c.levels.length > 0 && coreLeft(island, lv) === 0;
}
/** 寶箱：島心曾經七盞全金，或（舊條件）島上每一關都曾經全金——任一成立就開（P3 §11 第 2 題 A，不寫遷移） */
function chestOpen(island, lv) {
  const c = islandCore(island), L = lv || {}, all = ((island && island.levels) || []).map((l) => l.code);
  if ((L[c.key] || [])[1] === 1) return true;
  return all.length > 0 && all.every((k) => (L[k] || [])[1] === 1);
}
/** 本週一～日哪幾天有自學：days＝日期字串陣列（YYYY-MM-DD），回 7 個 true／false */
function weekDays(days, today) {
  const set = new Set(days || []), ws = Date.parse(weekStart(`${today}T12:00:00+08:00`) + "T00:00:00Z");
  return Array.from({ length: 7 }, (_, i) => set.has(new Date(ws + i * 864e5).toISOString().slice(0, 10)));
}

/** §5.3 星數＝各關最高星等加總；完成關數＝最高星等 ≥1 的關數 */
function totals(lv) {
  const recs = Object.values(lv ?? {});
  return {
    stars: recs.reduce((n, r) => n + r[0], 0),
    completed: recs.filter((r) => r[0] >= 1).length,
  };
}

/** 本週起算日（臺北時間週一），回傳 YYYY-MM-DD */
function weekStart(date) {
  const tpe = new Date(new Date(date).getTime() + 8 * 3600e3); // 用 UTC 欄位讀臺北時間
  const dow = (tpe.getUTCDay() + 6) % 7; // 週一＝0
  tpe.setUTCDate(tpe.getUTCDate() - dow);
  return tpe.toISOString().slice(0, 10);
}

/** 換週就把本週星數歸零，再加這次多出來的星 */
function addWeekly({ weekly, since }, gained, now) {
  const ws = weekStart(now);
  return since === ws ? { weekly: weekly + gained, since } : { weekly: gained, since: ws };
}

/**
 * 排行：同分並列同一名次（1、1、3）。keys 由大到小比；回傳依名次排序的 [{...row, rank}]
 * 進度榜：keys＝[完成關數, 星數]；星數榜：[星數]；本週榜：[本週星數]
 */
function rank(rows, keys) {
  const cmp = (a, b) => { for (const k of keys) if (b[k] !== a[k]) return b[k] - a[k]; return 0; };
  const sorted = [...rows].sort(cmp);
  let r = 0;
  return sorted.map((row, i) => {
    if (i === 0 || cmp(sorted[i - 1], row) !== 0) r = i + 1;
    return { ...row, rank: r };
  });
}

/** 「再 N 顆星就追平前一名」：自己是第一名回 null */
function starsToCatchUp(ranked, seat, key = "stars") {
  const me = ranked.find((x) => x.seat === seat);
  if (!me || me.rank === 1) return null;
  const ahead = ranked.filter((x) => x.rank < me.rank);
  const prev = ahead[ahead.length - 1];
  return prev[key] - me[key];
}

// ── 存檔（P2 SPEC §4：第 2 版；第 1 版只讀不寫）──────────────────────────
// 記憶體裡的形狀（兩版共用，鍵都省略題本代碼）：
//   { lv:{關:[最高星等,曾經全金,挑戰次數]}, cd:{盲點:["t"|"d","YYYY-MM-DD"]}, ok:[盲點], sc:[關], mid:{k,i,res,q,t?}|null }
// 第 2 版字串：{"v":2,"L":{關:[星,全金,次數,故事卡,盲點串]},"mid":{…,"t":毫秒}}
//   盲點串一筆＝序號 1 字（36 進位，B1→1、B10→a）＋狀態 1 字（t／d 再接 3 字日期；o 不帶日期）

const DAY0 = Date.UTC(2026, 0, 1);
const dayToStr = (n) => new Date(DAY0 + n * 864e5).toISOString().slice(0, 10);
const strToDay = (s) => Math.round((Date.parse(`${s}T00:00:00Z`) - DAY0) / 864e5);

/** 日期 YYYY-MM-DD → 3 字（距 2026-01-01 天數，36 進位補零） */
function encodeDay(s) {
  const n = strToDay(s);
  if (!(n >= 0 && n < 36 ** 3)) throw new Error(`存檔日期超出範圍：${s}`);
  return n.toString(36).padStart(3, "0");
}
const decodeDay = (s3) => dayToStr(parseInt(s3, 36));

const splitBs = (code) => { // "1-1-B10" → ["1-1", 10]
  const m = /^(.+)-B(\d+)$/.exec(code);
  if (!m) throw new Error(`盲點代碼格式不符：${code}`);
  const n = Number(m[2]);
  if (!(n >= 1 && n <= 35)) throw new Error(`盲點序號超出 1–35：${code}`);
  return [m[1], n];
};

/** 一關的盲點串：entries＝[[序號, "t"|"d"|"o", 日期|null]] */
function encodeBsStr(entries) {
  return [...entries].sort((a, b) => a[0] - b[0])
    .map(([n, st, d]) => n.toString(36) + st + (st === "o" ? "" : encodeDay(d))).join("");
}
function decodeBsStr(str) {
  const out = [];
  for (let i = 0; i < str.length;) {
    const n = parseInt(str[i], 36), st = str[i + 1];
    if (st === "o") { out.push([n, "o", null]); i += 2; }
    else if (st === "t" || st === "d") { out.push([n, st, decodeDay(str.slice(i + 2, i + 5))]); i += 5; }
    else throw new Error(`盲點串無法解析：${str}`);
  }
  return out;
}

const sortObj = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })));
const empty = () => ({ lv: {}, cd: {}, ok: [], sc: [], mid: null });

/** 讀存檔（字串或物件；第 1、2 版都讀得進），回傳記憶體形狀（鍵已排序，方便比對） */
function decodeSave(raw) {
  if (raw == null || raw === "") return empty();
  const s = typeof raw === "string" ? JSON.parse(raw) : raw;
  const m = empty();
  if (s.v === 1) {
    for (const [k, r] of Object.entries(s.lv ?? {})) m.lv[k] = [r[0], r[1], r[2]];
    for (const [k, r] of Object.entries(s.cd ?? {})) m.cd[k] = [r[0], r[1]];
    m.ok = [...(s.ok ?? [])];
    m.sc = [...(s.sc ?? [])];
    m.mid = s.mid ?? null;
  } else if (s.v === 2) {
    for (const [k, r] of Object.entries(s.L ?? {})) {
      const [best, gold, tries, story, bs = ""] = r;
      if (best || gold || tries) m.lv[k] = [best, gold, tries];
      if (story) m.sc.push(k);
      for (const [n, st, d] of decodeBsStr(bs)) {
        const code = `${k}-B${n}`;
        if (st === "o") m.ok.push(code); else m.cd[code] = [st, d];
      }
    }
    m.mid = s.mid ?? null;
  } else throw new Error(`不認得的存檔版本：${s.v}`);
  m.lv = sortObj(m.lv); m.cd = sortObj(m.cd);
  const byNum = (a, b) => a.localeCompare(b, "en", { numeric: true });
  m.ok.sort(byNum); m.sc.sort(byNum);
  return m;
}

/** 寫存檔：一律第 2 版，回傳 JSON 字串 */
function encodeSave(m) {
  const L = {};
  const row = (k) => L[k] || (L[k] = [...((m.lv && m.lv[k]) || [0, 0, 0]), 0, []]); // 不用 ??=：代理（Apps Script）共用這支
  for (const k of Object.keys(m.lv ?? {})) row(k);
  for (const k of m.sc ?? []) row(k)[3] = 1;
  for (const [code, [st, d]] of Object.entries(m.cd ?? {})) { const [k, n] = splitBs(code); row(k)[4].push([n, st, d]); }
  for (const code of m.ok ?? []) { const [k, n] = splitBs(code); row(k)[4].push([n, "o", null]); }
  for (const r of Object.values(L)) r[4] = encodeBsStr(r[4]);
  const out = { v: 2, L: sortObj(L) };
  if (m.mid) out.mid = m.mid;
  return JSON.stringify(out);
}

/* ---------- P3 §1：四季與節氣（皇城圖像化第①步；日期一律臺北日期字串 YYYY-MM-DD） ---------- */
/** 季節：月份制 3–5 春／6–8 夏／9–11 秋／12–2 冬 */
function season(ymd) {
  const m = Number(String(ymd).slice(5, 7));
  return m >= 3 && m <= 5 ? "spring" : m >= 6 && m <= 8 ? "summer" : m >= 9 && m <= 11 ? "autumn" : "winter";
}
const SOLAR_NAMES = ["小寒", "大寒", "立春", "雨水", "驚蟄", "春分", "清明", "穀雨", "立夏", "小滿", "芒種", "夏至",
  "小暑", "大暑", "立秋", "處暑", "白露", "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至"];
// 壽星公式 21 世紀 C 值（依上表順序；每月兩個節氣）
const SOLAR_C = [5.4055, 20.12, 3.87, 18.73, 5.63, 20.646, 4.81, 20.1, 5.52, 21.04, 5.678, 21.37,
  7.108, 22.83, 7.5, 23.13, 7.646, 23.042, 8.318, 23.438, 7.438, 22.36, 7.18, 21.94];
// 公式例外（21 世紀已知；臺灣時間）：年-節氣序號 → 加減天數。2026 雨水已對照中央氣象署 115 年日曆資料表（2/18 23:52）
const SOLAR_FIX = { "2002-14": 1, "2008-9": 1, "2016-12": 1, "2019-0": -1, "2021-23": -1, "2026-3": -1,
  "2082-1": 1, "2084-5": 1, "2089-19": 1, "2089-20": 1 };
/** 某年第 i 個節氣（0＝小寒）是幾號 */
function solarTermDay(year, i) {
  const y = year % 100, L = i < 4 ? Math.floor((y - 1) / 4) : Math.floor(y / 4);
  return Math.floor(y * 0.2422 + SOLAR_C[i]) - L + (SOLAR_FIX[year + "-" + i] || 0);
}
/** 今天所在的節氣名（例：2026-11-28 → 小雪）；只支援 2001–2099 年 */
function solarTerm(ymd) {
  const Y = Number(String(ymd).slice(0, 4)), m = Number(String(ymd).slice(5, 7)), d = Number(String(ymd).slice(8, 10));
  let i = (m - 1) * 2 + 1; // 從本月第二個節氣往回找
  if (d < solarTermDay(Y, i)) i--;
  if (i >= 0 && d < solarTermDay(Y, i)) i--;
  return SOLAR_NAMES[(i + 24) % 24]; // 1 月 5 日前＝前一年的冬至
}

/* ---------- P3 §5：百鍊之塔・數學算力階（第④步） ----------
   出題全部由程式依「階、層、種子」算出，同種子必出同題：前台出題、代理用同一支重算判對錯（P2 §5.3）。
   塔紀錄 rec＝[最高過層, 第 1 層最佳秒, 第 2 層最佳秒, …]（0＝還沒過）；不倒數、不上排行榜、只和自己比。 */
const TOWER_Q = 10;        // 一層 10 題
const TOWER_PASS = 9;      // 答對 ≥9 題過層
const TOWER_FAST_MS = 1000; // 1 秒內作答
const TOWER_FAST_RUN = 3;   // 連續 3 題 1 秒內 → 提醒「看清楚再答」（只提醒、不扣分）
const TOWER_FLOORS = { ma: ["二位數加減", "三位數加法（進位）", "三位數減法（借位）", "九九乘法", "九九反推除法", "大數位值（萬、億）",
  "二位數乘一位數", "三位數乘一位數", "二位數乘二位數", "三位數除以一位數", "除以二位數（估商）", "二位小數加減"] };
const TOWER_SEED_MAX = 2147483647;

function twRng(seed) { // mulberry32：同種子同序列（Apps Script 與瀏覽器結果一致，只用 32 位元整數運算）
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const twInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const twComma = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const twDigits = (n) => String(n).split("").map(Number);
/* 逐位不進位：各位相加只留個位（進位漏加） */
function twNoCarry(a, b) { let s = 0, p = 1; while (a > 0 || b > 0) { s += ((a % 10 + b % 10) % 10) * p; a = Math.floor(a / 10); b = Math.floor(b / 10); p *= 10; } return s; }
/* 逐位大減小（借位沒減） */
function twAbsDigit(a, b) { let s = 0, p = 1; while (a > 0 || b > 0) { s += Math.abs(a % 10 - b % 10) * p; a = Math.floor(a / 10); b = Math.floor(b / 10); p *= 10; } return s; }
/* 乘一位數各位只寫個位、進位漏加 */
function twMulNoCarry(a, b) { let s = 0, p = 1; while (a > 0) { s += ((a % 10) * b % 10) * p; a = Math.floor(a / 10); p *= 10; } return s; }
/* 乘法有進位時漏加進位：各位乘積各自取個位以外的部分丟掉 */
const twHasCarry = (a, b) => twDigits(a).reverse().some((d, i) => d + (twDigits(b).reverse()[i] || 0) >= 10);
const twHasBorrow = (a, b) => twDigits(a).reverse().some((d, i) => d < (twDigits(b).reverse()[i] || 0));

/* 誘答：先放常見錯誤，再用鄰近數補；全部 ≥0、不等於正解、不重複。fmt＝數字轉選項字串 */
function twOpts(r, ans, errs, near, fmt, min) {
  const lo = min == null ? 0 : min, seen = {}, out = [];
  seen[fmt(ans)] = 1;
  const add = (v) => { if (out.length >= 3 || !(v >= lo) || !Number.isFinite(v)) return; const s = fmt(v); if (seen[s]) return; seen[s] = 1; out.push(s); };
  errs.forEach(add);
  const nb = near.slice();
  for (let i = nb.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = nb[i]; nb[i] = nb[j]; nb[j] = t; }
  nb.forEach((d) => add(ans + d));
  for (let d = 1; out.length < 3; d++) { add(ans + d); add(ans - d); }
  const all = [fmt(ans)].concat(out);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = all[i]; all[i] = all[j]; all[j] = t; }
  return all;
}
const twQ = (text, ans, opts, v) => ({ text: text, ans: ans, opts: opts, v: v });

/* 各層出一題（v＝運算元，測試檢查範圍用） */
const TW_MA = [
  function (r) { // 1 二位數加減
    const a = twInt(r, 10, 99); let b = twInt(r, 10, 99); while (b === a) b = twInt(r, 10, 99);
    if (r() < 0.5) { const s = a + b; return twQ(a + " ＋ " + b + " ＝ ？", String(s), twOpts(r, s, [twHasCarry(a, b) ? s - 10 : s + 10, twNoCarry(a, b)], [1, -1, 10, -10, 2], String), [a, b]); }
    const x = Math.max(a, b), y = a === b ? x - 1 : Math.min(a, b), d = x - y;
    return twQ(x + " － " + y + " ＝ ？", String(d), twOpts(r, d, [twHasBorrow(x, y) ? d + 10 : d - 10, twAbsDigit(x, y)], [1, -1, 10, -10, 2], String), [x, y]);
  },
  function (r) { // 2 三位數加法（進位）
    let a, b, k = 0;
    do { a = twInt(r, 100, 899); b = twInt(r, 100, 999 - a < 100 ? 100 : 999 - a); k++; } while ((!twHasCarry(a, b) || a + b > 999) && k < 50);
    const s = a + b;
    return twQ(a + " ＋ " + b + " ＝ ？", String(s), twOpts(r, s, [twNoCarry(a, b), s - 10, s - 100], [10, -10, 1, -1, 100], String), [a, b]);
  },
  function (r) { // 3 三位數減法（借位）
    let a, b, k = 0;
    do { a = twInt(r, 200, 999); b = twInt(r, 100, a - 1); k++; } while (!twHasBorrow(a, b) && k < 50);
    const d = a - b;
    return twQ(a + " － " + b + " ＝ ？", String(d), twOpts(r, d, [twAbsDigit(a, b), d + 10, d + 100], [10, -10, 1, -1, -100], String), [a, b]);
  },
  function (r) { // 4 九九乘法
    const a = twInt(r, 2, 9), b = twInt(r, 2, 9), p = a * b;
    return twQ(a + " × " + b + " ＝ ？", String(p), twOpts(r, p, [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b], [1, -1, 2, -2], String, 1), [a, b]);
  },
  function (r) { // 5 九九反推除法
    const a = twInt(r, 2, 9), b = twInt(r, 2, 9), c = a * b;
    return twQ(c + " ÷ " + a + " ＝ ？", String(b), twOpts(r, b, [b + 1, b - 1, b + 2], [1, -1, 2, -2, 3], String, 1), [c, a]);
  },
  function (r) { // 6 大數位值（萬、億）
    const PL = ["個", "十", "百", "千", "萬", "十萬", "百萬", "千萬", "億", "十億"];
    if (r() < 0.5) { // 「3,040 萬＝？」寫成阿拉伯數字（位值錯一位＝多或少一個 0）
      const big = r() < 0.5, k = twInt(r, 101, 9999), unit = big ? 100000000 : 10000, n = k * unit;
      return twQ(twComma(k) + (big ? " 億" : " 萬") + " ＝ ？", twComma(n), twOpts(r, n, [n * 10, n / 10, big ? k * 10000 : k * 100000000], [], twComma, 1), [k, unit]);
    }
    let n, ds, d, pos, k = 0; // 數字 n 裡某個只出現一次的數字在哪一位
    do { n = twInt(r, 10000000, 999999999); ds = String(n).split(""); pos = twInt(r, 2, ds.length - 1); d = ds[ds.length - 1 - pos]; k++; }
    while ((d === "0" || ds.filter((x) => x === d).length !== 1) && k < 80);
    const ans = PL[pos], cand = [pos + 1, pos - 1, pos + 4, pos - 4, pos + 2, pos - 2].filter((i) => i >= 0 && i < PL.length).map((i) => PL[i]);
    const seen = {}, wrong = cand.filter((x) => !seen[x] && (seen[x] = 1)).slice(0, 3), all = [ans].concat(wrong);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = all[i]; all[i] = all[j]; all[j] = t; }
    return twQ("「" + twComma(n) + "」的「" + d + "」在哪一位？", ans + "位", all.map((x) => x + "位"), [n, pos]);
  },
  function (r) { // 7 二位數乘一位數
    const a = twInt(r, 12, 99), b = twInt(r, 2, 9), p = a * b;
    return twQ(a + " × " + b + " ＝ ？", String(p), twOpts(r, p, [twMulNoCarry(a, b), p - 10, p + 10, p + b], [10, -10, 1, -1, b, -b], String, 1), [a, b]);
  },
  function (r) { // 8 三位數乘一位數
    const a = twInt(r, 100, 999), b = twInt(r, 2, 9), p = a * b;
    return twQ(a + " × " + b + " ＝ ？", String(p), twOpts(r, p, [twMulNoCarry(a, b), p - 100, p - 10, p + 10], [10, -10, 100, -100, 1, -1], String, 1), [a, b]);
  },
  function (r) { // 9 二位數乘二位數
    const a = twInt(r, 11, 99), b = twInt(r, 11, 99), p = a * b;
    return twQ(a + " × " + b + " ＝ ？", String(p), twOpts(r, p, [a * (b % 10) + a * Math.floor(b / 10), p - a, p + a, p - 100], [10, -10, 100, -100, 1, -1], String, 1), [a, b]);
  },
  function (r) { // 10 三位數除以一位數（整除）
    const b = twInt(r, 2, 9), q = twInt(r, Math.max(12, Math.ceil(100 / b)), Math.floor(999 / b)), a = q * b;
    const drop0 = /0/.test(String(q).slice(1)) ? Number(String(q).replace(/0/g, "")) : q * 10;
    return twQ(a + " ÷ " + b + " ＝ ？", String(q), twOpts(r, q, [drop0, q + 1, q - 1, q + 10], [1, -1, 10, -10, 2], String, 1), [a, b]);
  },
  function (r) { // 11 除以二位數（估商，整除）
    const b = twInt(r, 11, 99), q = twInt(r, 2, 9), a = q * b;
    return twQ(a + " ÷ " + b + " ＝ ？", String(q), twOpts(r, q, [q + 1, q - 1, q + 2], [1, -1, 2, -2, 3], String, 1), [a, b]);
  },
  function (r) { // 12 二位小數加減（以百分之一為單位算，避免浮點誤差）
    const f = (c) => (c / 100).toFixed(2), a = twInt(r, 101, 999); let b = twInt(r, 101, 999); while (b === a) b = twInt(r, 101, 999);
    if (r() < 0.5) { const s = a + b; return twQ(f(a) + " ＋ " + f(b) + " ＝ ？", f(s), twOpts(r, s, [twHasCarry(a, b) ? s - 10 : s + 10, twNoCarry(a, b), s - 100], [10, -10, 1, -1, 100], f, 1), [a, b]); }
    const x = Math.max(a, b), y = a === b ? x - 1 : Math.min(a, b), d = x - y;
    return twQ(f(x) + " － " + f(y) + " ＝ ？", f(d), twOpts(r, d, [twHasBorrow(x, y) ? d + 10 : d - 10, twAbsDigit(x, y), d + 100], [10, -10, 1, -1, 100], f, 1), [x, y]);
  },
];

/** 出一層 10 題：回 [{text, ans, opts:[4 個選項字串], v}]；同一層不出同一題。不認得的階或層回 null */
function towerFloor(stair, floor, seed) {
  const gen = stair === "ma" ? TW_MA[floor - 1] : null;
  if (!gen || !(seed >= 1 && seed <= TOWER_SEED_MAX) || Math.floor(seed) !== seed) return null;
  const r = twRng(seed * 31 + floor), out = [], seen = {};
  for (let k = 0; out.length < TOWER_Q && k < 200; k++) { const q = gen(r); if (seen[q.text]) continue; seen[q.text] = 1; out.push(q); }
  return out;
}
/** 判對錯：picked＝學生選的 10 個選項字串；回答對題數（代理用同一支重算） */
function towerScore(stair, floor, seed, picked) {
  const qs = towerFloor(stair, floor, seed);
  if (!qs || !Array.isArray(picked) || picked.length !== TOWER_Q) return -1;
  return qs.filter((q, i) => String(picked[i]) === q.ans).length;
}
/** 快答提醒次數：ms＝每題作答毫秒；連續 3 題 <1 秒算一次，提醒後重新數 */
function towerFast(ms) {
  let run = 0, n = 0;
  (ms || []).forEach((t) => { if (Number(t) < TOWER_FAST_MS) { run++; if (run >= TOWER_FAST_RUN) { n++; run = 0; } } else run = 0; });
  return n;
}
/**
 * 這一層開放了沒（P3 §13.1）：floors＝該階可用層號（towerFloors 的結果，由小到大）。
 * 第一個可用層一定開；之後要過了「前一個可用層」（rec[0]≥它）；中間不可用的層跳過。
 * 之後才補成可用的小號層若 ≤rec[0]，直接開放（不倒退）。數學 floors＝1–12，結果和逐層開放相同。
 */
function towerOpen(stair, rec, floor, floors) {
  const list = floors || towerFloors(stair), i = list.indexOf(floor), top = (rec && rec[0]) || 0;
  if (i < 0) return false;
  return i === 0 || top >= list[i - 1] || floor <= top;
}
/**
 * 一層打完：correct＝答對題數、sec＝用時（整數秒）。
 * 回 {pass, gold, first, best:原本最佳秒(0＝沒有), rec:新紀錄}。
 * 金階＝這層已經有最佳紀錄、這次過層且比最佳紀錄快（P3 §11 第 1 題 A）；第一次過層只記成最佳紀錄。沒過層的用時不算紀錄。
 */
function towerResult(rec, floor, correct, sec) {
  const r = (rec || [0]).slice(), best = r[floor] || 0, pass = correct >= TOWER_PASS;
  if (!pass) return { pass: false, gold: false, first: false, best: best, rec: r }; // 沒過層：紀錄原封不動
  while (r.length <= floor) r.push(0);
  const s = Math.max(1, Math.round(Number(sec) || 0)), gold = best > 0 && s < best;
  if (!best || s < best) r[floor] = s;
  r[0] = Math.max(r[0] || 0, floor);
  return { pass: true, gold: gold, first: !best, best: best, rec: r };
}
/** 兩份塔紀錄合併（本機還沒上傳的 ＋ 伺服器的）：最高層取大、各層最佳取小（0＝沒有） */
function towerMerge(a, b) {
  const x = a || [0], y = b || [0], n = Math.max(x.length, y.length), out = [Math.max(x[0] || 0, y[0] || 0)];
  for (let i = 1; i < n; i++) { const p = x[i] || 0, q = y[i] || 0; out.push(p && q ? Math.min(p, q) : p || q); }
  return out;
}

/* ===== 百鍊塔・國語字詞階（ch）、社會常識階（so）、校本・成語階（xb）：從題本抽題（P3 §13.1、§13.2、§13.4；xb＝FQ 線 2026-12-20）===== */
const TOWER_STAIR_SUBJ = { ch: "國語", ma: "數學", so: "社會", xb: "校本" }; // 階 → 題本科目（代理只收對應科目題本那一格）
const TOWER_TW = { 字音: 0, 字義: 0, 字形: 0, 詞義: 1, 情境: 1 }; // 塔題類 → 0＝該課字層（2n−1）、1＝詞層（2n）
const TOWER_POOL_MIN = 10;  // 題池 ≥10 題才開層
const TOWER_POOL_FULL = 20; // 目標每層 20 題
const TW_L = ["A", "B", "C", "D"];

/** 一道題本題目 → 塔題目項（配合題一項拆一題）；格式不對的回 [] */
function twItems(q) {
  if (!q || !q.id) return [];
  if (q.type === "配合") {
    const ans = {}, left = q.left || [], right = q.right || [];
    String(q.answer || "").toUpperCase().replace(/\s/g, "").split(",").forEach((x) => { if (x) ans[x.slice(0, -1)] = x.slice(-1); });
    if (right.length !== 4) return [];
    return left.map((t, i) => ({ key: q.id + "#" + (i + 1), stem: q.stem + "\n" + t, opts: right.map((x, k) => ({ L: TW_L[k], text: String(x) })), ans: ans[i + 1] || "" }));
  }
  const o = q.options || [];
  if (o.length !== 4) return [];
  return [{ key: q.id, stem: q.stem, opts: o.map((x, k) => ({ L: TW_L[k], text: String(x) })), ans: String(q.answer || "").trim().toUpperCase() }];
}
const twOk = (it) => TW_L.indexOf(it.ans) >= 0 && it.opts.every((o) => o.text.trim()) && new Set(it.opts.map((o) => o.text)).size === 4;
const twSize = (x) => (Array.isArray(x) ? x.length : x ? Object.keys(x).length : 0);

/**
 * 該階的題池：回 {層號: [題目項…]}（題目項＝{key, stem, opts:[{L,text}×4], ans}，依 key 排序）；數學或沒有題本回 null。
 * 國語：島號 n、題目 tw（塔題類）屬字音／字義／字形 → 層 2n−1，詞義／情境 → 層 2n。
 * 社會：結構裡帶 tower 的關、slots 標「基礎」那幾格的全部題 → 第 tower 層。
 * 校本（xb）：結構裡帶 tower 的關、該關的配合題（拆題）＋純文字選擇題（沒有素材、不在題組）→ 第 tower 層；
 *   是非題、看圖題（素材類型＝圖片）、閱讀題組留在闖關練，不進塔（FQ 線範本 v3）。
 * @param book 題本檔（data/study-orbit/<代碼>.json）；structure＝index.json 該本的 structure
 */
function towerPool(stair, book, structure) {
  if ((stair !== "ch" && stair !== "so" && stair !== "xb") || !book) return null;
  const lv = {}, out = {};
  ((structure && structure.islands) || []).forEach((isl) => (isl.levels || []).forEach((l) => { lv[l.code] = { n: Number(isl.id), tower: Number(l.tower), slots: l.slots || [] }; }));
  (book.questions || []).forEach((q) => {
    const L = lv[q.level];
    if (!L) return;
    let f = 0;
    if (stair === "ch") { const t = TOWER_TW[q.tw]; if (t !== undefined && L.n >= 1) f = 2 * L.n - 1 + t; }
    else if (stair === "so") { if (L.tower >= 1 && L.slots[q.slot - 1] === "基礎") f = L.tower; }
    else if (L.tower >= 1 && !q.group && !q.materialType && (q.type === "配合" || q.type === "選擇")) f = L.tower;
    if (f) twItems(q).filter(twOk).forEach((it) => { (out[f] = out[f] || []).push(it); });
  });
  Object.keys(out).forEach((f) => out[f].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)));
  return out;
}
/** 代理快取用：{層號: {key: 正解字母}}（題目項陣列或已是對照表都可以） */
function towerAnsMap(pool) {
  const out = {};
  Object.keys(pool || {}).forEach((f) => {
    const x = pool[f];
    if (Array.isArray(x)) { out[f] = {}; x.forEach((it) => { out[f][it.key] = it.ans; }); } else out[f] = x;
  });
  return out;
}
/** 該階可用層號（由小到大）：數學＝1–12；國社＝題池 ≥10 題的層（pool 可以是 towerPool 或 towerAnsMap 的結果） */
function towerFloors(stair, pool) {
  if (stair === "ma") return TOWER_FLOORS.ma.map((_, i) => i + 1);
  return Object.keys(pool || {}).map(Number).filter((f) => f >= 1 && twSize(pool[f]) >= TOWER_POOL_MIN).sort((a, b) => a - b);
}
/** 國社出一層 10 題：同一個亂數產生器洗牌取 10 個不同 key、每題選項再洗牌；同種子必出同題。題池不到 10 題或種子不對回 null */
function towerFloorBank(pool, floor, seed) {
  const items = pool && pool[floor];
  if (!Array.isArray(items) || items.length < TOWER_Q || !(seed >= 1 && seed <= TOWER_SEED_MAX) || Math.floor(seed) !== seed) return null;
  const r = twRng(seed * 31 + floor), a = items.slice();
  const mix = (x) => { for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = x[i]; x[i] = x[j]; x[j] = t; } return x; };
  return mix(a).slice(0, TOWER_Q).map((it) => ({ key: it.key, stem: it.stem, opts: mix(it.opts.slice()), ans: it.ans }));
}
/**
 * 國社判對錯：keys＝10 個題目 key、picked＝學生選的 10 個「原始字母」（A–D，不是畫面上的位置）。
 * key 不重複且都在該層、picked 都是 A–D，否則 −1（不算）。靠題號＋原始字母判，不靠種子重算（題本勘誤改字不會誤判）。
 */
function towerScoreBank(pool, floor, keys, picked) {
  const m = towerAnsMap({ x: pool && pool[floor] }).x;
  if (!m || !Array.isArray(keys) || !Array.isArray(picked) || keys.length !== TOWER_Q || picked.length !== TOWER_Q) return -1;
  const ks = keys.map(String);
  if (new Set(ks).size !== TOWER_Q || ks.some((k) => !Object.prototype.hasOwnProperty.call(m, k))) return -1;
  if (picked.some((p) => TW_L.indexOf(String(p)) < 0)) return -1;
  return ks.filter((k, i) => m[k] === String(picked[i])).length;
}
const TOWER_STAIR_TITLE = { ch: "國語・字詞階", ma: "數學・算力階", so: "社會・常識階", xb: "校本・成語階" };
/**
 * 各層層名（陣列索引＝層號−1，沒有的層＝""）：數學＝TOWER_FLOORS.ma；
 * 國語＝「〈課名〉・字／詞」（課名取該島第一關名稱「・」前面）；社會、校本＝帶 tower 那一關的名稱。
 */
function towerNames(stair, structure) {
  if (stair === "ma") return TOWER_FLOORS.ma.slice();
  const out = [];
  const put = (f, s) => { while (out.length < f) out.push(""); out[f - 1] = s; };
  ((structure && structure.islands) || []).forEach((isl) => {
    const lv = isl.levels || [];
    if (stair === "ch") {
      const n = Number(isl.id), name = String((lv[0] && lv[0].name) || isl.name || "").split("・")[0];
      if (n >= 1 && lv.length) { put(2 * n - 1, name + "・字"); put(2 * n, name + "・詞"); }
    } else lv.forEach((l) => { if (Number(l.tower) >= 1) put(Number(l.tower), String(l.name || "")); });
  });
  return out;
}
// ===== END rules.mjs（自動產生）=====

// ===== BEGIN classview.mjs（自動產生）=====
// 來源：scripts/classos/study-orbit/classview.mjs（自動複製，勿手改；改正本後跑 node scripts/build-so-proxy.mjs）
// 教師專區「自學星圖」分頁的彙整（P3 SPEC §4，第③步）。純函式、node 可測；
// 代理 v2.27 的 orbit_class／orbit_student 用同一支（build-so-proxy.mjs 把本檔去掉 import／export 後貼進 .gs，U83）。
// 輸出只有座號與數字（盲點、關卡只給代碼，名稱由教師頁從班網公開題本檔對照），不含姓名、查詢碼、作答原文。
// ⚠️ 代理是 Apps Script：不用 ??=、?.，名稱一律 cv 開頭（避免和代理、rules.mjs 撞名，建置時會檢查）。

const CV_SINCE = "2026-11-28"; // days／cw／wr 從代理 v2.26 部署這天起累積（部署前的日子不補）
const CV_STUCK_TRIES = 2;      // 卡關＝挑戰 ≥2 次仍 0 星
const CV_STUCK_SEATS = 3;      // 一關有 ≥3 人卡關＝卡關星
const CV_DUE_CARDS = 3;        // 到期沒複習 ≥3 張才提醒
const CV_STREAK_GOOD = 5;      // 連續天數 ≥5（正向）
const CV_TODO_MAX = 5;

const CV_DAY0 = Date.UTC(2026, 0, 1);
function cvDayStr(n) { return new Date(CV_DAY0 + n * 864e5).toISOString().slice(0, 10); }
function cvAddDays(ymd, n) { return new Date(Date.parse(ymd + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10); }
function cvDiff(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }
function cvSave(raw) { // 存檔字串或物件 → 記憶體形狀；壞檔當空檔（不讓一位學生的壞檔擋住全班）
  try { return decodeSave(raw == null ? null : raw); } catch (e) { return decodeSave(null); }
}
function cvShort(book, code) { return code.indexOf(book + "-") === 0 ? code.slice(book.length + 1) : code; }

/** 題本結構 → 每座島 {id, name, keys:[一般關…], core:島心鍵, virtual}（鍵一律省略題本代碼，和存檔一致） */
function cvIslands(book) {
  const isl = ((book.structure || {}).islands) || [];
  return isl.map(function (x) {
    const island = { id: x.id, levels: (x.levels || []).map(function (l) { return { code: cvShort(book.code, l.code), name: l.name }; }) };
    const c = islandCore(island);
    return { id: String(x.id), name: x.name || "", island: island, keys: c.levels, core: c.key, virtual: c.virtual };
  });
}

/** 一關的格子值：-1 沒玩、0 試過沒過、1–3 最高星等 */
function cvCell(lv, k) { const r = lv[k]; if (!r) return -1; return r[0] >= 1 ? r[0] : (r[2] > 0 ? 0 : -1); }
/** 一座島的熱圖格：0 沒玩、1 卡關（試過沒過）、2 部分過關、3 全過、4 島心全金（寶箱開） */
function cvIslandState(isl, lv) {
  if (chestOpen(isl.island, lv)) return 4;
  const all = isl.keys.concat([isl.core]).map(function (k) { return cvCell(lv, k); });
  if (all.every(function (v) { return v >= 1; })) return 3;
  if (all.some(function (v) { return v >= 1; })) return 2;
  if (all.some(function (v) { return v === 0; })) return 1;
  return 0;
}

/** 本週、上週有自學的天數；days＝代理存的天數（距 2026-01-01） */
function cvWeekCount(days, today) {
  const ws = weekStart(today + "T12:00:00+08:00"), pws = cvAddDays(ws, -7);
  let cur = 0, prev = 0;
  (days || []).forEach(function (n) { const d = cvDayStr(n); if (d >= ws && d <= today) cur++; else if (d >= pws && d < ws) prev++; });
  return { cur: cur, prev: prev };
}
function cvWk(arr, ws) { // 週計數 [起算日, …]；不是本週＝全 0；v2.28 前的 wr 只有 3 格，缺的格當 0
  const a = Array.isArray(arr) && arr[0] === ws ? arr.slice() : [ws];
  while (a.length < 4) a.push(0);
  return a;
}
/**
 * 百鍊之塔（v2.29 三階，P3 §13.4）：tws＝{座號: {ch:[…], ma:[最高過層, 各層最佳秒…], so:[…]}} → 每一階各層停住人數（0＝還沒過任何層）。
 * 回 [{stair, title, names, at, played, who, none}]（依 國語、數學、社會；沒有人玩過的階不列）；三階都沒人玩回 null。國社層名從題本結構取。
 * v2.30（FK 線）：who[f]＝停在第 f 層的座號（who[0]＝玩過但還沒過任何一層）、none＝沒玩過的座號；at 不變（at[0] 仍含沒玩過）。
 */
const CV_STAIRS = ["ch", "ma", "so", "xb"]; // xb＝校本・成語階（FQ 線 2026-12-20，代理 v2.31）
function cvTower(seats, tws, books) {
  const out = [];
  CV_STAIRS.forEach(function (st) {
    const book = (books || []).find(function (b) { return b.subject === TOWER_STAIR_SUBJ[st]; });
    const names = towerNames(st, book && book.structure), n = names.length, at = [], who = [], none = []; let played = 0;
    for (let i = 0; i <= n; i++) { at.push(0); who.push([]); }
    seats.forEach(function (s) {
      const r = ((tws || {})[s] || {})[st];
      if (!r) { at[0]++; none.push(s); return; }
      const f = Math.min(n, Math.max(0, r[0] || 0));
      played++; at[f]++; who[f].push(s);
    });
    if (played) out.push({ stair: st, title: TOWER_STAIR_TITLE[st], names: names, at: at, played: played, who: who, none: none });
  });
  return out.length ? out : null;
}

/**
 * 全班彙整。
 * @param {object} a
 *   books：[{code, subject, structure}]（班網 index.json）
 *   seats：在學座號（名冊；不含體驗座號）
 *   saves：{題本: {座號: 存檔字串|物件}}（缺＝沒玩）
 *   mes：{座號: {days, cw, wr, streak}}（streak＝代理算好的「現在」連續天數）
 *   tws：{座號: {ch／ma／so:[最高過層, 各層最佳秒…]}}（v2.28 百鍊之塔、v2.29 三階；缺＝沒玩）
 *   today：臺北日期 YYYY-MM-DD
 */
function classView(a) {
  const today = a.today, ws = weekStart(today + "T12:00:00+08:00");
  const seats = (a.seats || []).slice().sort(function (x, y) { return x - y; });
  const N = seats.length, mes = a.mes || {};
  const out = {
    ok: true, today: today, weekStart: ws, since: CV_SINCE, n: N,
    kpi: {}, todo: [], heat: [], bsTop: [], usage: {}, tower: null, week: {},
  };
  let lit = 0, slots = 0;
  const stuck = [], bsCount = {}, bsSeats = {}, bsOk = {}, due = {};
  (a.books || []).forEach(function (book) {
    const isl = cvIslands(book), bySeat = ((a.saves || {})[book.code]) || {};
    const keys = []; isl.forEach(function (x) { x.keys.concat([x.core]).forEach(function (k) { keys.push(k); }); });
    const stuckN = {};
    const rows = {}, detail = {};
    seats.forEach(function (s) {
      const m = cvSave(bySeat[s]), lv = m.lv;
      rows[s] = isl.map(function (x) { return cvIslandState(x, lv); });
      detail[s] = keys.map(function (k) { return cvCell(lv, k); });
      keys.forEach(function (k) {
        const r = lv[k];
        if (r && r[0] >= 1) lit++;
        if (r && r[0] === 0 && r[2] >= CV_STUCK_TRIES) stuckN[k] = (stuckN[k] || 0) + 1;
      });
      Object.keys(m.cd).forEach(function (code) {
        const c = m.cd[code];
        if (c[0] === "t" && c[1] >= ws) { const full = book.code + "-" + code; bsCount[full] = (bsCount[full] || 0) + 1; (bsSeats[full] = bsSeats[full] || []).push(s); }
        if (c[0] === "d" && cvDiff(c[1], today) >= 7) due[s] = (due[s] || 0) + 1;
      });
      m.ok.forEach(function (code) { const full = book.code + "-" + code; (bsOk[full] = bsOk[full] || []).push(s); }); // v2.30：已克服（不限本週）
    });
    slots += N * keys.length;
    keys.forEach(function (k) { if ((stuckN[k] || 0) >= CV_STUCK_SEATS) stuck.push({ book: book.code, key: k, n: stuckN[k] }); });
    out.heat.push({
      book: book.code, subject: book.subject || "",
      islands: isl.map(function (x) { return { id: x.id, name: x.name, keys: x.keys, core: x.core, virtual: x.virtual }; }),
      keys: keys, rows: rows, detail: detail,
    });
  });
  stuck.sort(function (x, y) { return y.n - x.n || (x.book + x.key).localeCompare(y.book + y.key, "en", { numeric: true }); });

  // 週資料
  let d3 = 0, cwT = 0, cwP = 0, wrA = 0, wrC = 0, wrT = 0;
  const zero = [], good = [];
  seats.forEach(function (s) {
    const me = mes[s] || {}, wc = cvWeekCount(me.days, today), wr = cvWk(me.wr, ws);
    // v2.30（FK 線）：u＝本週三種練習回合數合計（0＝本週三種都沒練）
    out.week[s] = { days: weekDays((me.days || []).map(cvDayStr), today), n: wc.cur, streak: me.streak || 0, due: due[s] || 0, u: wr[1] + wr[2] + wr[3] };
    if (wc.cur >= 3) d3++;
    if (wc.cur === 0 && wc.prev >= 2) zero.push(s);
    if ((me.streak || 0) >= CV_STREAK_GOOD) good.push(s);
    const cw = cvWk(me.cw, ws);
    cwT += cw[1]; cwP += cw[2]; wrA += wr[1]; wrC += wr[2]; wrT += wr[3];
  });

  out.kpi = {
    week3: { n: d3, of: N },
    bright: { lit: lit, of: slots, pct: slots ? Math.floor(lit / slots * 100 + 0.5) : 0 }, // 四捨五入（ROUND_HALF_UP）
    stuck: { n: stuck.length, levels: stuck },
    due: { pass: cwP, tries: cwT, pct: cwT ? Math.floor(cwP / cwT * 100 + 0.5) : null },
  };
  // v2.30（FK 線）：seats＝本週拿到、還沒克服的座號（人數＝n）；ok＝這張卡已克服的座號（克服要等 7 天確認，所以不限本週）
  out.bsTop = Object.keys(bsCount).map(function (c) { return { code: c, n: bsCount[c], seats: bsSeats[c], ok: bsOk[c] || [] }; })
    .sort(function (x, y) { return y.n - x.n || x.code.localeCompare(y.code, "en", { numeric: true }); }).slice(0, 5);
  out.usage = { after: wrA, core: wrC, tower: wrT };
  out.tower = cvTower(seats, a.tws, a.books);

  // 📌 這週需要您看的事：照順序挑，最多 5 句；一句一種事
  const todo = [];
  if (zero.length) todo.push({ t: "zero", seats: zero });
  stuck.slice(0, 2).forEach(function (x) { todo.push({ t: "stuck", book: x.book, key: x.key, n: x.n }); });
  if (out.bsTop.length) todo.push({ t: "bs", code: out.bsTop[0].code, n: out.bsTop[0].n });
  const dueSeats = seats.filter(function (s) { return (due[s] || 0) >= CV_DUE_CARDS; }).map(function (s) { return { seat: s, n: due[s] }; });
  if (dueSeats.length) todo.push({ t: "due", seats: dueSeats });
  if (good.length) todo.push({ t: "streak", seats: good });
  out.todo = todo.slice(0, CV_TODO_MAX);
  return out;
}

function cvTowerOf(tw) {
  const o = {};
  CV_STAIRS.forEach(function (st) { if (tw && Array.isArray(tw[st])) o[st] = tw[st]; });
  return Object.keys(o).length ? o : null;
}

/**
 * 個人頁（點座號）。
 * @param {object} a  books、today 同上；seat；saves：{題本: 存檔}；me：{days, cw, wr, streak}；tw：{ch／ma／so:[…]}（百鍊之塔）
 */
function studentView(a) {
  const today = a.today, ws = weekStart(today + "T12:00:00+08:00"), me = a.me || {};
  const books = (a.books || []).map(function (book) {
    const m = cvSave(((a.saves || {})[book.code])), isl = cvIslands(book);
    const cards = Object.keys(m.cd).map(function (code) {
      const c = m.cd[code];
      return { code: book.code + "-" + code, st: c[0] === "t" ? "todo" : cvDiff(c[1], today) >= 7 ? "due" : "wait", date: c[1] };
    }).sort(function (x, y) { return x.code.localeCompare(y.code, "en", { numeric: true }); });
    return {
      book: book.code, subject: book.subject || "",
      islands: isl.map(function (x) {
        return { id: x.id, name: x.name, core: x.core, virtual: x.virtual,
          keys: x.keys, cells: x.keys.map(function (k) { return cvCell(m.lv, k); }), coreCell: cvCell(m.lv, x.core),
          state: cvIslandState(x, m.lv) };
      }),
      cards: cards, overcome: m.ok.length,
    };
  });
  const wc = cvWeekCount(me.days, today), cw = cvWk(me.cw, ws), wr = cvWk(me.wr, ws);
  return {
    ok: true, seat: a.seat, today: today, weekStart: ws, since: CV_SINCE, books: books,
    days: weekDays((me.days || []).map(cvDayStr), today), weekN: wc.cur, streak: me.streak || 0,
    usage: { after: wr[1], core: wr[2], tower: wr[3] }, due: { pass: cw[2], tries: cw[1] },
    tower: cvTowerOf(a.tw), // {ch／ma／so: [最高過層, 各層最佳秒…]}，只留玩過的階；都沒玩＝null
  };
}
// ===== END classview.mjs（自動產生）=====
