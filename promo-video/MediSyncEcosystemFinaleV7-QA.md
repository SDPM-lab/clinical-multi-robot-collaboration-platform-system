# MediSync Ecosystem Finale V7 驗收

**1920 × 1080，30 fps，240 幀，8.0 秒。** V6 的獨立成片和 Composition 保留。正式 Vue 與其他 Phase 未修改。

## V6 與 V7 時間軸

| 畫面 | V6 | V7 |
| --- | --- | --- |
| 網頁拉遠 | f0–35 | f0–29，前景 f3 起接入 |
| 畫面牆 | f36–120 | f30–77，前、中、遠層速度持續不同 |
| 遠／中／前景開始轉向 | f121／130／140 起 | f75／83／91 起，另加 0–2 幀的圖層錯峰 |
| Logo Morph | f201–251 | f122 起接入原始 SVG，f158 鎖定 |
| 品牌完成並穩定 | f321–359 | f207–239，約 1.1 秒 |
| 總長 | 360 幀／12.0 秒 | 240 幀／8.0 秒 |

## 素材與連續性

- V6 的 Schedule History 引用 `medisync-ecosystem-finale-v2/history.png` 舊四卡截圖。V7 改用本機 Schedule History V9 正式 Vue 渲染的最後一幀，原片解析度 1920 × 1080。五卡為 Total tasks 11／Completed 6／Cancelled 1／Delayed 0／Failed 4。開場到匯聚都由同一個頁面實例沿用這張素材。
- 前、中、遠的頁面從滑行位置逐步插值至與 Logo 共享的 viewBox 座標。插值兩端斜率為零，因此進入匯聚時接續原滑行速度，最後在 Logo 座標減速停穩。頁面由原尺寸連續收窄成橘色條，原始 Logo 在幾何片段收束期間開始揭露。原版 SVG 路徑與 MediSync Wordmark 保留。
- 對 240 幀逐幀解碼並抽樣比對，f77→78 和 f122→123 的畫面變化延續前一幀，片尾沒有空白或全畫面重置。f207 後排除字幕的相鄰幀平均像素差最大約 0.0012/255（960 × 540 檢視）。提供瀑布、匯聚、Morph、Logo Lock 和最終畫面影格。
- 參照本地鏡頭卡及 [video-shotcraft 鏡頭畫廊](https://vincentwei1021.github.io/video-shotcraft/) 的 page-waterfall-wall、depth-layer-moves、mosaic-reframe。附件只有文字，V6 螢幕錄影的直接比對未執行。本機 V6 成片與原始 Composition 已核對。

## 旁白、字幕與 Sonic Logo

採用附件指定的精簡文案，同 V6 的臺灣華語音色重新合成。未對既有音檔做變速。

| 台詞 | 語音標記 | 字幕 |
| --- | --- | --- |
| 高效派遣、直觀視覺化與智慧調度。 | 0.10–3.646 秒 | f3–109 |
| MediSync，簡化繁瑣任務，讓醫護更專注照護。 | 3.767–7.982 秒 | f113–239 |

V7 沿用 V6 的 `medisync-sonic-logo.wav`。音效從 f146 起，原音主 Attack 位於 0.400 秒，對應 f158（5.267 秒）的 Logo Lock。解碼成片 AAC 後，主音段互相關量測峰值位移為 0 個樣本，混音峰值約 −3.44 dBFS。TypeScript 與 diff 空白檢查通過。
