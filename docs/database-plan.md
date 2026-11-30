# 資料庫設計

後端使用 PostgreSQL 16，透過 EF Core（Npgsql）存取。建立方式與常用指令見 `backend/Server/Data/DATA.md`。

## 資料表

| 資料表 | 主鍵 | 重點欄位與關聯 |
| --- | --- | --- |
| `robots` | `id`（C01…W03） | `ros_name`（hospital_robot_1…，唯一）、類型、能力 |
| `places` | `id`（RMF waypoint，如 `ward_a_2`） | 名稱、類型、`sort_index`（與 PPO 地點索引一致） |
| `tasks` | `id`（uuid） | `task_code`（T0001…，唯一）、起終點 → `places`、指定／指派機器人 → `robots`、狀態、時間、出發座標 |
| `task_capabilities` | (`task_id`, `capability`) | → `tasks` |
| `task_events` | `id` | 任務狀態變化：狀態、機器人、回報者（api／ppo／rmf／system）、時間 → `tasks` |
| `users` | `id`（文字） | `email`（不分大小寫唯一）、密碼雜湊 |
| `system_state` | `key` | 系統設定，例如模擬的 `boot_id` |

狀態、任務類型、優先級、能力以文字保存並以 CHECK 限制可用值。被任務引用的地點與機器人不可刪除。

## 決策

1. **機器人 ID 與 PPO 一致**：後端、資料庫、前端使用 C01…W03；ROS／RMF／PPO 訊息使用 `ros_name`，後端以 `robots` 對照。
2. **任務代碼用資料庫流水號**：重啟後不會從 T0001 重新開始。
3. **任務寫入方式**：後端在記憶體保有任務供即時處理，每次變更立即寫入資料庫，啟動時載回。
4. **即時資料不入庫**：電量、位置、連線狀態、Nav2 路徑只放在後端記憶體。
5. **帳號**：存在 `users`；舊的 `App_Data/accounts.json` 在資料庫初始化時匯入（可重複執行，只補缺少的帳號）。
6. **任務地點必須是 `places` 中的地點**，否則建立任務時回傳 400。

## 之後可做

- 機器人電量等即時資料的歷史快照表。
- 任務查詢量大時，歷史改為分頁讀取資料庫，而非全部載入記憶體。
