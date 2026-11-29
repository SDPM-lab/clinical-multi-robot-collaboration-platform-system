# 資料庫 ER 圖

由 `scripts/generate-er-diagram.py` 從實際資料庫產生，請勿手動修改；資料表變更後重新執行。設計說明見 `database-plan.md`。

- `PK` 主鍵、`FK` 外鍵、`UK` 唯一；`nullable` 表示可以沒有值。
- `||--o{` 一對多（必填）；`|o--o{` 一對多（可空，例如任務尚未指派機器人）。
- `users`、`system_state` 與其他表沒有外鍵關聯。

```mermaid
erDiagram
    places ||--o{ tasks : "destination"
    places ||--o{ tasks : "source"
    robots |o--o{ task_events : "robot at the time"
    robots |o--o{ tasks : "assigned robot"
    robots |o--o{ tasks : "requested robot"
    tasks ||--o{ task_capabilities : "requires"
    tasks ||--o{ task_events : "status history"
    places {
        text id PK
        text name
        text type
        text level_name
        int sort_index
    }
    robots {
        text id PK
        text ros_name UK
        text name
        text robot_type
        text model
        text manufacturer
        text description_package
        text level_name
        text_array capabilities
    }
    system_state {
        text key PK
        text value
        timestamptz updated_at
    }
    task_capabilities {
        uuid task_id PK,FK
        text capability PK
    }
    task_events {
        bigint id PK
        uuid task_id FK
        text status
        text robot_id FK "nullable"
        text source
        timestamptz occurred_at
    }
    tasks {
        uuid id PK
        text task_code UK
        text task_type
        text source_place_id FK
        text destination_place_id FK
        text priority
        text status
        text requested_robot_id FK "nullable"
        text assigned_robot_id FK "nullable"
        boolean dispatched
        boolean is_simulated
        timestamptz simulation_queued_at "nullable"
        text simulation_robot_id "nullable"
        timestamptz scheduled_at "nullable"
        timestamptz started_at "nullable"
        timestamptz finished_at "nullable"
        double start_x "nullable"
        double start_y "nullable"
        text note "nullable"
        timestamptz created_at
    }
    users {
        text id PK
        citext email UK
        text name
        text password_hash
        text avatar_url "nullable"
        timestamptz created_at
    }
```
