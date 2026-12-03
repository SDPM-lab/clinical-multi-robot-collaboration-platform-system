# MediSync PPO Scheduling Prototype V10

成片 1920 × 1080、30 FPS、750 幀／25 秒。V9 Composition 為 720 幀／24 秒，保留原版。正式 Vue 與 PPO 訓練程式未修改。

## 演算法與畫面核對

部署來源為同專案的 `hospital_ppo_scheduler.py`、`experiments/fleet_sizing/rl/{observation,action_mask,reward,environment,train}.py`，以及 seed 7101 的部署模型與訓練 metadata。V10 影片資料由 `scripts/verify-ppo-v10-demo.py` 匯出，模型載入和推論在 CPU 離線執行，接近時間採部署使用的 TravelTimeModel。

| 項目 | V9 → V10 |
| --- | --- |
| 七台 Feature Matrix | 保留列和順序，逐項指示能力、電量與狀態，最右欄標示 Allow 或 Blocked。初始電量和機器人狀態是示範輸入，實際矩陣由部署同源 Encoder 產生。 |
| Observation | 98 維 float32，41 任務欄（5 任務類型 + 4 優先級 + 16 起點 + 16 目的地，皆 one-hot），56 車隊欄（7 × 8），1 車隊負載不均衡。所有七台都保留在向量內。 |
| 每台八欄 | Capability、Assignable、Busy、Load、Approach、Tasks ahead、Battery SoC、Battery block。Capability 判斷 task type 是否在該機器人 capabilities；Assignable 是狀態 idle 或 busy 的觀測特徵，Busy 檢查是否已有 current_task_id。負載與前方任務數除以 10、接近時間除以 600 秒，並限制於 0–1。 |
| Battery | Battery block 特徵代表 charging 或 returning_to_charge。Action Mask 另做電池可行性佇列修復，新任務必須留在佇列內。預測行程含回充準備，最低預留 SoC 為 15%；執行期低於 25% 的回充觸發另有流程。影片保留這兩類判斷的差別。 |
| Action Mask | 7 位 NumPy bool，順序 C01、C02、M01、M02、W01、W02、W03，無 No-op／Wait。遮罩先檢查能力與可排程狀態，再做電池可行性。實際 RMF 派工再排除 busy、charging、returning_to_charge、offline、error；無可用機器人時等待或回報由排程層處理。 |
| Actor / Critic | 保留橘色網路視覺並呈現兩個分支。Actor 選擇有效動作，Critic 估計狀態價值供訓練。線條為概念示意。 |
| Reward／更新 | 正式部署 checkpoint 的訓練權重為等待 0.40、接近時間 0.35、前方任務數 0.15、派工後負載不均衡 0.10。等待另外依任務優先級加權。畫面只呈現有實作的項目，示意更新沒有提供虛構的 Reward 數字。 |
| 實測派工 | T0002 Medication delivery，Pharmacy → Ward A。遮罩為 [0,0,1,1,0,0,0]。核對部署模型 SHA-256 後，以 `predict(..., deterministic=True, action_masks=mask)` 得到 action 2＝M01。這是部署模型在指定示範輸入上的正式推論結果。 |

## 分鏡與音訊

| 幀 | 內容 |
| --- | --- |
| 0–59 | 品牌／PPO 開場 |
| 60–239 | 七台 Feature Matrix 與資格遮罩 |
| 240–349 | 全部 98 維與獨立 Action Mask，各自進入策略網路 |
| 350–429 | Actor 選擇有效動作；Critic 評估狀態 |
| 430–595 | Offline Training；模擬、新狀態與 Reward、經驗、Advantage、更新策略 |
| 596–672 | Trained Policy Inference，回饋迴路收起，顯示 T0002／M01 |
| 673–749 | 延續 T0002／M01，從實際 L1 RMF 導航圖畫出 Pharmacy → Ward A 路線 |

繁中語音各段起點為 f60、f240、f430、f596，使用正常合成語速，依各段檔案時間軸核對字幕。畫面使用原版 MediSync 標誌。未取得提到的 V9 螢幕錄影原檔，以本機 V9 Composition 為編輯基準。找不到可驗證的 T0002／M01 Gazebo 執行錄影，所以片尾用實際院區導航圖做路線示意，沒有呈現或主張真實 Gazebo 執行結果。

## 輸出檢查

最終 H.264 成片逐幀解碼 750 幀，沒有空白影格。檢查 f349→350 的觀測格、 f600 的訓練／推論標題、f630 的指派卡和 f680 的導航交接，修正了首輪抽幀發現的疊字與過淡過場。AAC 混音解碼峰值為 −7.1 dBFS。TypeScript 與 Git diff 空白檢查通過。關鍵影格表附有各段幀號。
