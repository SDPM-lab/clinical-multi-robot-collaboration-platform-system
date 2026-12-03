# PPO V11｜需求與實作核對

規格為 1920 × 1080、30 FPS、750 幀／25 秒，與 V10 同長。沿用 V10 的開場、矩陣與 98D／Action Mask 元件。V10、Vue 與 PPO 演算法維持原版。

## 依第 04、05、06 章核對需求

| 來源 | 影片採用的敘述 |
| --- | --- |
| [04 PPO Design](../experiments/fleet_sizing/docs/04_ppo_design/README.md) | 98D 由 41 任務特徵（5 類型、4 優先級、16 起點、16 終點）、七台各 8 欄、1 車隊負載不均衡組成。布林 Action Mask 獨立於 Observation，禁止動作的機器人仍在完整狀態裡。Actor 選擇有效動作，Critic 評估狀態價值供訓練。可視節點為示意。 |
| [05 Reward Weight Selection](../experiments/fleet_sizing/docs/05_reward_weight_selection/README.md) | 以 Nav2 校準後的 Sweep 12 為準。W/A/Q/I 為 0.40／0.35／0.15／0.10，依序表示等待、預估接近時間、前方任務數、派工後負載不均衡。影片用四個可讀的成本名稱，避免「任務效率」被誤解為完成率獎勵。 |
| [06 PPO vs Baselines](../experiments/fleet_sizing/docs/06_ppo_vs_baselines/README.md) | 正式比較是 Nav2 校準的排程模擬，使用 seed 7101 的 Sweep 12 模型。部分指標較佳，部分較差。影片聚焦可行派工與學習流程，不用單一示範推論推廣成全面效能結論或 Gazebo 成績。 |
| V10 驗證資料 | 示範 T0002 的遮罩依 C01、C02、M01、M02、W01、W02、W03 排列，為 [0,0,1,1,0,0,0]。指定 checkpoint 的確定性推論輸出索引 2＝M01。此畫面是模型在示範輸入上的結果。 |

**核對後的敘事**：完整 Observation 與 Action Mask 進入 MaskablePPO，Actor 從允許動作中選擇。離線訓練透過模擬回傳新狀態與 Reward，使用經驗更新策略。推論使用已訓練的策略進行指派，無 Reward 更新。派工結果可交給後續執行系統。

## V10 → V11 分鏡

| 幀 | V11 |
| --- | --- |
| 0–349 | 直接重用 V10 開場、矩陣、Observation 與 Mask。觀測格進入 Policy 時沿用位置起點。 |
| 350–437 | Actor 與 Critic 共用中央構圖，分支依序亮起，右側留出文字。 |
| 438–583 | 網路留在原位、降低強度。中央展開 Action → Simulation → Reward → Policy update。 |
| 584–677 | 回饋完全退場，保留同一張網路，轉為 Inference。七個動作中強調已選的 M01。 |
| 678–749 | M01 從 Actor 輸出移入指派結果，顯示 T0002 · Medication Delivery、Assignment Confirmed 與 Ready for task execution。 |

附件目錄只有文字，未取得 V10 螢幕錄影；對照本機 V10 Composition 和 MP4。未找到可驗證的 T0002／M01 Gazebo 執行影片，依本次需求移除導航圖並停在指派確認。

旁白重新合成後段兩句，以原速輸出。訓練句於 f438 開始，字幕 f441–580；推論句於 f584 開始，字幕 f587–745。前半沿用 V10 語音及字幕。

最終影片解碼 750 幀，逐幀確認含有效前景。抽查 Actor、Critic、Reward、Inference 與末段卡片交接；原網路已在指派卡落定前退場，標題分次揭露，字幕與主畫面分區。混音無削波。TypeScript 與 Git diff 空白檢查通過。
