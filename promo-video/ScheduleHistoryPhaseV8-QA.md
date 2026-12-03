# Schedule History Phase 6 V8 驗收

輸出為 1920 × 1080、30 fps、420 幀（14 秒，與本機 V7 Composition 相同）。V7、正式 Vue 與其他 Phase 保留。

## V7 與 V8 介面對照

| 項目 | V7 | V8 |
| --- | --- | --- |
| 頁面 | Remotion 中的 React 重建 | 直接掛載正式 `ScheduleHistoryView.vue`，共用 `HistorySummary.vue`、`HistoryMetric.vue`、正式 CSS、設計 Token 與英文翻譯 |
| 導覽與構圖 | 結尾加入 Navbar | 影片工作區直接掛載頁面元件，開場保留 MediSync Logo 與 Wordmark |
| 統計 | 五卡，與前一天比較 | 五卡依原始 Vue 狀態計數與前週比較。Total tasks 11、Completed 6、Cancelled 1、Delayed 0、Failed 4 |
| 日期 | Daily | Weekly，2026/11/29，Mon, November 23, 2026 – Sun, November 29, 2026 |
| 表格 | 58 px 列高，11 筆同時可見 | 繼承原始 Vue 的 72 px 最小列高與 12 × 14 px 內距，保留八欄與原生捲動區。構圖可讀六筆，其餘仍在原生捲動區 |
| T0009 | High、16:52–17:04、12 min | Medication delivery、M02、Pharmacy → Ward A、Normal、Completed、16:51–16:55、1 min、4 min |
| 詳情 | 影片仿製的黃色面板 | 正式黃色漸層、面板尺寸、欄位對齊及間距。T0009 的 Created at／Scheduled start 為 11/29/2026, 16:48／16:51，Note 為 Unavailable |
| 地圖 | 靜態參考 SVG | 原生 `HospitalMiniMap.vue`，使用正式 `rmf-navigation.json`，保留地圖控制、樓層及原版提示文案 |

資料來源是影片用的 11 筆當週任務與 6 筆前週任務。各卡差值 +5／+3／0／0／+2 由兩週資料及 Vue 比較邏輯產生，零變化顯示原版 no change。T0009 只定義一次，其 delay 欄沿用後端紀錄的獨立值，列表、選取、黃色詳情和地圖共享該筆物件。地圖以正式導航圖算出 Nurse Reception → Pharmacy → Ward A。原文保留：Source and destination reference only; this map does not show the recorded execution path.

使用本機五卡版 Vue 來源 `df2c470`。附件目錄只有文字，兩張對照圖與約 15.3 秒的錄影無法直接核對。附件沒有提供剩餘任務及前週數字，本版沿用 V7 示範紀錄與比較樣本。

## 驗收影格

| 幀 | 檢查 |
| --- | --- |
| 92 | 五張卡片已落位，五個計數完整 |
| 156 | Weekly、日期範圍、原始篩選列與欄位可見 |
| 206 | Row Embed 完成，可讀六列，表格位於畫面中央 |
| 227 | T0009 已選取，保留原始左側細橘線 |
| 304 | 完成向左讓位，黃色 Task details 可讀 |
| 375 | 原生地圖控制、參考說明與三個 Route steps |
| 419 | 五卡、六列與右側資訊完整同框，無 Navbar |

## 動態與清晰度

- 直接以 1920 × 1080 HTML 版面渲染字型、圖示與地圖。五卡落位後移除透視，列表用原生像素尺寸。最後鏡頭正面固定。
- 卡片 f23–82 依序進場，f91–115 接上列表。f117–205 保留資料列淡入、轉正和陰影回收；f225 點選；f240–290 工作區連續重排；右側漸次顯示。
- 420 幀可解碼。逐幀抽樣檢查 f117–224，表格區單列的最大橘色水平覆蓋為 23 px（960 × 540 檢視），畫面未出現橘色橫向接縫。f390 到片尾，相鄰影格差異平均值最大為 0.003/255。其餘峰值來自字幕出現或統計區與表格的交接。
- 保留 V7 的繁體中文旁白、字幕與音效素材，可見六列的落位音效和 T0009 點選依幀對齊。TypeScript 和 Git diff 空白檢查通過。

## 重建 Vue 轉接層

在 `promo-video` 執行 `node adapters/schedule-history-v8/build.mjs /path/to/five-card/frontend`。Vite 從指定的正式 Vue 工作目錄讀取元件，輸出到本影片的 public 資料夾。Remotion 可直接使用已建好的本地檔案。
