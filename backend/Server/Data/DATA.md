# 資料庫（PostgreSQL）

設計與決策見 `docs/database-plan.md`。

## 檔案

| 檔案 | 用途 |
|---|---|
| `Records.cs` | 資料表結構：一個類別一張表 |
| `MediSyncDbContext.cs` | 主鍵、外鍵、唯一、CHECK 限制；程式存取資料庫的入口 |
| `SeedData.cs` | 固定資料：7 台機器人、16 個地點（也是後端機器人名冊的來源） |
| `EfTaskPersistence.cs` | 任務寫入與載回（tasks、task_capabilities、task_events、system_state） |
| `DatabaseInitializer.cs` | 套用 migration，並匯入 `App_Data/accounts.json` 的帳號 |
| `DesignTimeDbContextFactory.cs` | 讓 `dotnet ef` 知道要連哪個資料庫 |
| `Migrations/` | 資料表結構的版本紀錄，依序套用 |

帳號的讀寫在 `Services/Auth/AccountStorage.cs`。

## 資料表

| 資料表 | 存什麼 |
|---|---|
| `robots` | 機器人名冊。`id` 為 C01…W03（同 PPO），`ros_name` 為 hospital_robot_1… |
| `places` | 任務地點，`id` 為 RMF waypoint 名稱（如 `ward_a_2`） |
| `tasks` | 任務目前狀態 |
| `task_capabilities` | 任務需要的能力 |
| `task_events` | 任務狀態變化紀錄（何時、變成什麼、誰回報） |
| `users` | 登入帳號 |
| `system_state` | 系統設定，例如模擬的 `boot_id` |

機器人電量、位置等即時資料不存資料庫，只放在後端記憶體。

## 第一次建立

```bash
sudo -u postgres createuser --createdb "$USER"   # 資料庫使用者 = 自己的 Linux 帳號，不用密碼
createdb medisync
cd backend
dotnet tool restore
dotnet run --project Server -- --init-database   # 建表並匯入帳號
```

開發環境啟動後端時也會自動套用新的 migration。未設定連線字串時，後端不用資料庫（任務只存在記憶體、帳號存在 `accounts.json`）。

## 修改資料表

1. 改 `Records.cs` 或 `MediSyncDbContext.cs`
2. `dotnet ef migrations add 名稱 --project Server --output-dir Data/Migrations`
3. `dotnet ef database update --project Server`
4. 把 `Migrations/` 一起 commit

## 查看資料

```bash
psql -d medisync -c "select task_code, status, assigned_robot_id from tasks order by task_code"
psql -d medisync -c "select occurred_at, status, robot_id, source from task_events order by id"
```
