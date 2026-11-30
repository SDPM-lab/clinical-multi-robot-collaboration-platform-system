namespace Server.Data;

// 資料庫資料表對應的類別。與 Models/ 下的商業邏輯類別分開，
// 讓資料表結構可以獨立調整而不改變 API 格式。
// 欄位名稱由 EFCore.NamingConventions 自動轉成 snake_case（例如 TaskCode -> task_code）。

// robots：機器人名冊。Id 與 PPO 內部的邏輯 ID 相同（C01…W03）；
// RosName 是 ROS／RMF／PPO 訊息中使用的名稱（hospital_robot_1…）。
public class RobotRecord
{
    public string Id { get; set; } = string.Empty;
    public string RosName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string RobotType { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public string Manufacturer { get; set; } = string.Empty;
    public string DescriptionPackage { get; set; } = string.Empty;
    public string LevelName { get; set; } = string.Empty;
    public List<string> Capabilities { get; set; } = [];
}

// places：任務起點與終點。Id 是 RMF 導航圖的 waypoint 名稱（例如 ward_a_2）。
public class PlaceRecord
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string LevelName { get; set; } = string.Empty;
    public int SortIndex { get; set; }
}

// tasks：任務目前的狀態。狀態變更的完整紀錄在 task_events。
public class TaskRecord
{
    public Guid Id { get; set; }
    // 顯示用代碼 T0001…，由 task_code_seq 流水號產生，重啟後也不會重複。
    public string TaskCode { get; set; } = string.Empty;
    public string TaskType { get; set; } = string.Empty;
    public string SourcePlaceId { get; set; } = string.Empty;
    public string DestinationPlaceId { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? RequestedRobotId { get; set; }
    public string? AssignedRobotId { get; set; }
    // 已送交 PPO 派工。
    public bool Dispatched { get; set; }
    // Development 模擬任務（不經 ROS）。
    public bool IsSimulated { get; set; }
    public DateTimeOffset? SimulationQueuedAt { get; set; }
    public string? SimulationRobotId { get; set; }
    public DateTimeOffset? ScheduledAt { get; set; }
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? FinishedAt { get; set; }
    // 開始執行時機器人所在的 RMF 座標（公尺）。
    public double? StartX { get; set; }
    public double? StartY { get; set; }
    public string? Note { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public PlaceRecord? Source { get; set; }
    public PlaceRecord? Destination { get; set; }
    public RobotRecord? RequestedRobot { get; set; }
    public RobotRecord? AssignedRobot { get; set; }
    public List<TaskCapabilityRecord> Capabilities { get; set; } = [];
    public List<TaskEventRecord> Events { get; set; } = [];
}

// task_capabilities：任務需要的能力，一個任務零到多筆。
public class TaskCapabilityRecord
{
    public Guid TaskId { get; set; }
    public string Capability { get; set; } = string.Empty;
}

// task_events：任務狀態時間線，每次狀態改變記一筆。
public class TaskEventRecord
{
    public long Id { get; set; }
    public Guid TaskId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? RobotId { get; set; }
    // 由誰回報：api（使用者操作）、ppo、rmf、system（例如模擬重啟時退回）。
    public string Source { get; set; } = string.Empty;
    public DateTimeOffset OccurredAt { get; set; }
}

// users：登入帳號（取代 App_Data/accounts.json）。
public class UserRecord
{
    // 一般帳號為 GUID 字串；內建開發帳號為固定字串 hospital-rmf-development-account。
    public string Id { get; set; } = string.Empty;
    // citext：不分大小寫比較與唯一。
    public string Email { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

// system_state：系統層級的鍵值設定，例如最後一次看到的模擬 boot_id。
public class SystemStateRecord
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public DateTimeOffset UpdatedAt { get; set; }
}
