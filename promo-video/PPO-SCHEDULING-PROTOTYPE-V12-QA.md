# MediSync PPO V12｜視覺與演算法驗收

1920 × 1080、30 FPS、750 幀／25 秒。V11 保留。正式 Vue、訓練程式、模型和示範推論資料皆保留原版。

| 場景 | V11 → V12 |
| --- | --- |
| A：Robot Feature Matrix | 保留七列和原始矩陣格，底部新增與表格分離的圖例。狀態以垂直 Allowed／Blocked chips 呈現，保留逐列及逐欄進場。 |
| B：Two inputs, two roles | 98D 格從小幅錯位收整，七個 mask chips 分兩排逐個落位。底部以獨立流程條區分兩種輸入各自的角色。 |
| C：Inside MaskablePPO | 分為 Inputs、中央策略網路與右側 Actor／Critic 說明。兩條狀態路徑和獨立遮罩線依順序揭露。 |
| D：Training | 以派工、醫院、量表和更新圖示表示四個節點。橘色進度連線走完一圈，從 PPO 更新返回下一回合派工。兩個附註區列出實際成本與經驗更新。 |
| E：Inference／Assignment | 回到同一張網路，關閉 Critic 與訓練回饋的高亮。選中的 M01 從候選區移到結果側，Task input、Policy output、Assigned robot 形成三段結果，最後打勾。 |

## 技術內容

- 第 04 章設計為 98 維 Observation 與 7 位獨立布林 Action Mask。98 維包括 41 個任務特徵、56 個車隊特徵和 1 個負載不均衡指標。畫面保留所有機器人的狀態。
- 第 05、06 章的 Sweep 12 Reward 使用等待、接近時間、前方任務數、派工後負載不均衡，權重分別為 0.40、0.35、0.15、0.10。Training 圖沿用四個實際名目與概念示意。
- T0002 / M01 來自 V10 已核對的示範輸入與部署模型離線推論，Action Mask 為 [0,0,1,1,0,0,0]。M01 索引為 2，允許選擇。影片保留 Demo assignment，並將推論與離線更新分開。
- 新的 Observation／Mask 與策略旁白使用自然 synth 速度，其他段落沿用已有繁體語音。旁白及字幕分段從 f60、f223、f350、f442、f584 開始，字幕比段落起點晚 3 幀。新語句有效聲音分別落在 f229–312、f356–436。
