# PPO Scheduling V14｜視覺精修與驗收

V13 與 V14 皆為 1920 × 1080、30 FPS、750 幀／25 秒。沿用前版的觀測資料、模型示意、播放時序與字幕。正式 Vue 與 PPO 演算法均保留。

| 場景 | V13 → V14 |
| --- | --- |
| Matrix | 移除表格下方底色及 Legend 小卡，改成手繪星號、文字圖例和「能力與即時狀態」短黃筆。 |
| Two Inputs | 保留 98D tile cascade。兩組摘要文字在全屏中央，取消分隔線；按文字、黃色筆跡、下一段文字、第二筆黃線的順序揭露。 |
| Inside MaskablePPO | 移除底條，改成深灰、粗體和橘色箭頭構成的單行摘要。保留 Actor 短筆觸，Critic 以網路支線引導視線。 |
| Training | 去除訓練經驗小卡，標註從 Reward 一側移至 PPO Update 一側。短橘筆描繪原有回饋箭頭；Advantage 與 Clipped PPO update 保留為次要文字。 |
| Inference | 網路不變，底部以 TRAINED POLICY 為中心，文字完成後再畫黃色 Marker。畫面不再顯示訓練迴圈。 |
| Assignment | 保留 T0002 → M01、Demo assignment 與手繪勾，移除最終摘要條。此版沿用既有音軌。 |

藉由幀索引驅動 opacity、文字位移與 SVG stroke-dashoffset。筆跡位於文字後方，黑底中文字幕的排版與時序沿用前版。

附件目錄只有文字，未取得所述的五張截圖與錄影原檔，因此以本機 V13 MP4 輸出及 Composition 對照。

最終解碼檢查 750 幀均有有效內容，抽查六幕及其交接。Training 標註與回饋箭頭分區，檢查標題、字幕安全區與黃色 Marker。V14 與 V13 AAC 逐包雜湊相同，TypeScript 與 Git diff 空白檢查通過。
