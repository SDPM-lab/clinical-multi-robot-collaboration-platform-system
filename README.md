# MediSync

醫療院所多機器人協作平台，讓護理人員透過網頁建立廢棄物運送、衣物回收、檢體運送、藥品配送與病房服務等任務。後端以 PostgreSQL 保存任務，ROS 2 端由 Maskable PPO 排程器選擇機器人，再交給 Open-RMF 做交通協調、Nav2 導航，並在 Gazebo 模擬七台 AgiBot G1。

快速啟動指令另見 [QUICKSTART.md](QUICKSTART.md)。

---

## 系統架構全貌

```
┌──────────────────────────────────────────────────────────────────┐
│  瀏覽器 (醫護人員)                                                │
│  frontend/  (Vue 3 + Vite + Three.js)  dev server，/api 代理到 5100 │
└────────────────┬─────────────────────────────────────────────────┘
                 │ HTTP REST /api/...
                 ▼
┌──────────────────────────────────────┐     ┌──────────────────────┐
│  backend/  ASP.NET Core 8  :5100     │◄───►│  PostgreSQL（medisync）│
│  ・登入、任務、排程、機器人狀態 API     │     └──────────────────────┘
│  ・HTTP POST 任務到 :5050            │
│  ・以 rosbridge (ws :9091) 訂閱狀態   │
└────────┬───────────────────▲─────────┘
         │ POST /api/hospital/tasks     │ /fleet_states、/hospital_task_status、
         ▼                              │ /hospital_ppo_assignment、/task_summaries…
┌─────────────────────────────┐  ┌──────┴──────────────────────┐
│  hospital_ros_api_bridge.py │  │  rosbridge_websocket :9091  │
│  FastAPI  :5050             │  └─────────────────────────────┘
└────────┬────────────────────┘
         │ pub /hospital_task_request (String, JSON)
         ▼
┌──────────────────────────────────────────┐
│  hospital_ppo_scheduler.py               │
│  ・Maskable PPO 正式模型選擇機器人         │
│  ・依能力、電量、忙碌狀態套用 Action Mask  │
│  ・pub /task_api_requests、              │
│    /hospital_ppo_assignment、            │
│    /hospital_task_status                 │
└────────┬─────────────────────────────────┘
         │ /task_api_requests (ApiRequest)
         ▼
┌──────────────────────────────────────────────┐
│  Open-RMF 核心 + hospital_fleet_adapter       │
│  ・交通排程、路徑規劃、門控、/fleet_states     │
└────────┬─────────────────────────────────────┘
         ▼
┌──────────────────────────────────────────────┐
│  hospital_g1_navigation_bridge.py → Nav2     │
│  → Gazebo 中的 AgiBot G1 × 7                 │
└──────────────────────────────────────────────┘
```

`hospital_rosbridge_ws_adapter.py` 另外在 ws :9090 以 rosbridge 格式推送 `/fleet_states`。

---

## 各資料夾說明

| 資料夾 | 內容 |
|--------|------|
| `frontend/` | Vue 3 + Vite 前端（見下方及 [frontend/README.md](frontend/README.md)） |
| `backend/` | ASP.NET Core 8 後端 API、資料庫與測試（前後端流程驗收清單見 [backend/README.md](backend/README.md)） |
| `ros2_ws/src/my_hospital_rmf/` | ROS 2 / Open-RMF 醫院套件：地圖、導航圖、fleet 設定、launch、節點 |
| `ros2_ws/src/robot_descriptions/` | Git submodule（`hospital-g1` 分支），機器人模型描述 |
| `experiments/fleet_sizing/` | 機隊規模、基準排程與 PPO 訓練實驗；`docs/` 有 01–07 章實驗紀錄，正式模型在 `results_rl/models/` |
| `blender/` | 醫院一樓 Blender 場景與匯出腳本（見 [blender/README.md](blender/README.md)） |
| `scripts/` | 啟動、停止、健康檢查與 VNC 腳本 |
| `docs/` | 資料庫 ER 圖、use case、各頁面欄位對齊與審查文件 |
| `config/` | Gazebo VNC 設定 |

### `frontend/`

**Vue 3 + Vite + Three.js** 醫院多機器人營運平台前端（Vue Router、vue-i18n、Tailwind CSS）。未登入時導向 `/login`；登入後在同一個外殼內切換 Overview、即時地圖、任務派遣、機器人狀態與排程歷史。任務派遣使用後端 API；部分儀表板資料仍為示範資料（`src/stores/demoFleetStore.js`），不能全部視為 ROS 即時資料。

| 路徑 | 用途 |
|------|------|
| `src/views/AppShellView.vue` | 應用程式共用外殼，負責 Navbar 與頁面切換 |
| `src/views/ClinicOverviewView.vue` | Overview 首頁 Dashboard 與三層診所模型 |
| `src/components/scene/HospitalScene.vue` | Three.js 場景、GLB 載入、透視相機取景、OrbitControls、燈光、陰影與資源清理 |
| `src/config/sceneAssets.js` | 3D 資產路徑、場景分層與嵌入式動態物件的精確過濾設定 |
| `public/models/` | 瀏覽器直接讀取的 GLB 模型資產 |
| `src/views/TaskDispatchView.vue`、`RobotFleetView.vue`、`ScheduleHistoryView.vue`、`LoginView.vue` | 任務派遣、機器人狀態、排程歷史與登入頁 |
| `src/components/dispatch/`、`robot-status/`、`history/`、`overview/` | 各頁面元件（任務表單、甘特圖、派遣地圖、機器人儀表等） |
| `src/services/` | `taskApi.js`、`sessionApi.js` 等後端 API 呼叫 |
| `src/stores/` | 登入、通知、ROS 連線狀態與示範機隊資料 |
| `src/i18n/` | 介面語系 |
| `src/router/` | Vue Router：`/` 為登入後主外殼，`/login` 為登入頁 |
| `vite.config.js` | Vite 設定；`/api` 代理到 `http://localhost:5100` |
| `test/` | Vitest 測試（`npm test`） |

### Overview 第一階段

目前已完成：

- 以 `GLTFLoader` 載入醫院 GLB。
- 3D 場景填滿整個瀏覽器，不放在 Dashboard 卡片內。
- 保留 GLB 原始材質、貼圖與家具顏色，不修改模型內的材質資料。
- 使用 `PerspectiveCamera` 與 `OrbitControls`，支援滑鼠旋轉、滾輪縮放和拖曳平移。
- 使用 `Box3` 自動計算模型邊界、將模型置中，並依模型尺寸與相機 FOV 自動調整初始距離。
- Resize 時更新透視相機 aspect 與 renderer 尺寸。
- 使用 sRGB 色彩空間、ACES Filmic tone mapping、柔和環境光、方向光及陰影地面。
- 限制 device pixel ratio，並使用 `ResizeObserver` 更新畫面尺寸。
- 顯示中文載入進度及明確的模型載入錯誤。
- Vue 元件卸載時清除動畫、OrbitControls、geometry、material、texture、shadow map、renderer 和 WebGL context。

上述「Overview 第一階段」描述的是初期 3D 場景建置；目前的任務派遣頁已另外提供建立任務、排程列表、Traffic Editor 路線及 F1 模型預覽。

### 3D 場景資產分層

| 資產／群組 | 現況 | 用途 |
|------------|------|------|
| `public/models/hospital_L1_environment.glb` | 已建立並由即時地圖載入 | 有效場景只掛載醫院建築、牆壁、地板、門、櫃台、設備及靜態家具；內嵌動態根節點不會進入可見場景 |
| `public/models/hospital_L1.glb` | 保留的一樓完整匯出模型 | 包含原場景中的機器人與人物，僅作來源／檢查用途，不由即時地圖載入 |
| `robot_*.glb` | 尚未建立／載入 | 未來由 OpenRMF／ROS 2 座標獨立控制 |
| `character_*.glb` | 尚未建立／載入 | 未來獨立控制人物位置、材質與動畫 |
| `environmentGroup` | 可見 | 靜態醫院環境；若未來需要素色材質，只能套用在此群組 |
| `robotGroup` | 隱藏 | 預留機器人圖層，目前不載入模型 |
| `characterGroup` | 隱藏 | 預留人物圖層，目前不載入模型 |
| `overlayGroup` | 隱藏 | 預留路線、標記和即時狀態圖層 |

原始 Blender 場景位於專案根目錄的 `blender/scenes/floor_L1.blend`。完整模型曾檢查到 3 個機器人、3 個坐姿女性訪客、1 個坐姿男性訪客、1 個站立人物、1 個女性訪客與 1 個護理師。`scripts/create-environment-glb.mjs` 會從完整 GLB 的有效場景根節點解除這些動態物件，不修改或刪除原始 Blender 場景，也不改動其他靜態 Node、Mesh、材質或貼圖。

Blender 場景儲存後，可在 `frontend` 目錄執行以下命令，一次重建完整模型與 Overview 環境模型：

```bash
cd frontend
npm run models:update
```

此命令會將 Blender 中目前可見的一樓物件匯出為 `public/models/hospital_L1.glb`，再產生不含動態人物與機器人場景根節點的 `public/models/hospital_L1_environment.glb`。

動態物件名稱設定集中在 `src/config/sceneAssets.js`。設定使用完整物件名稱，不使用模糊的 `robot` 或 `nurse` 關鍵字，避免將 `OpenRobotics` 靜態家具、`NurseTable` 或 `NurseMonitor` 誤判為動態物件。

### 啟動前端

```bash
cd frontend
npm install
npm run dev
```

Node.js 需為 `^22.18.0` 或 `>=24.12.0`（`package.json` 的 `engines`）。Vite 預設從 5173 開始；若要固定使用下列範例的 `5174` 埠，改用 `npm run dev -- --port 5174`；如埠已被占用，請以終端機顯示的實際網址為準。任務派遣等功能需要後端在 `http://localhost:5100` 執行。

其他除錯網址：`?robotDebug=1&cameraDebug=1&modelDebug=1`（機器人狀態頁視角）、`?cameraDebug=1&modelDebug=1`（Overview 視角）、`?mapCameraDebug=1`（即時地圖視角）。

其他 npm 指令：`npm test`（Vitest）、`npm run preview`、`npm run models:compress`、`npm run navigation:generate`（由 `nav_graphs` 產生 `public/generated/` JSON）、`npm run navigation:dispatch-map` / `navigation:dispatch-check`（派遣路線對應）。

### 調整 Task Dispatch 預設視角

```text
http://localhost:5174/?dispatchDebug=1&cameraDebug=1&modelDebug=1
```

`dispatchDebug=1` 直接開啟任務派遣頁；`cameraDebug=1` 顯示相機位置、目標與縮放欄位；`modelDebug=1` 顯示模型位移、旋轉與比例欄位。調整後按「儲存預設」，設定會存到**目前瀏覽器**的 localStorage，重新載入仍會套用；地圖右上角的重設圖示會回到儲存的視角。「原始預設」只套用程式初始值，按下「儲存預設」後才會保存。這些欄位只調整畫面顯示，並非 ROS 與 GLB 的精準座標校正。

目前派遣頁左側共用面板，可在「建立任務」與「任務排程」分頁間切換；預設顯示建立任務。右側地圖採用 `frontend/public/models/L1__flat.glb`。Graph 0 的可行走邊以 `frontend/public/generated/dispatch-route-mapping.json` 對應到 GLB 路段；房間展示分支不加入導航。來源雜湊、顯示修正、限制及重產生命令見 [L1 路線對應說明](frontend/docs/dispatch-route-mapping.md)。

正式建置檢查：

```bash
cd frontend
npm run build
```

若只看到載入畫面或錯誤訊息，請確認 `frontend/public/models/hospital_L1_environment.glb` 存在，並檢查瀏覽器開發者工具的 Network 與 Console。GLB 約 11 MB，第一次載入需要一些時間。


---

### `backend/`

**ASP.NET Core 8**（.NET 8）REST API，使用 Entity Framework Core + Npgsql 連 PostgreSQL。

| 路徑 | 用途 |
|------|------|
| `Server/Controllers/AuthController.cs` | `/api/auth`：CSRF token、註冊、登入、開發用快速登入、`me`、登出、個人資料 |
| `Server/Controllers/TaskController.cs` | `/api/v1/task`：任務建立、查詢、改排程、改優先度、中止、刪除，SSE 事件串流 `GET /api/v1/task/event/trace` |
| `Server/Controllers/RobotController.cs` | `/api/robots`：機器人名冊與狀態、connect / disconnect / confirm |
| `Server/Controllers/RobotInfoController.cs`、`PlaceController.cs`、`HealthController.cs` | `/api/v1/robot`、`/api/v1/place`（任務地點）、`/api/health` |
| `Server/Services/TaskService.cs`、`Services/Tasks/` | 任務邏輯、背景排程（`TaskScheduleWorker`）、以 HTTP 派送任務（`HttpTaskDispatcher`）、地點限制（`TaskProfileLocations`） |
| `Server/Services/RosBridgeTestService.cs`、`RobotStateStore.cs` | 透過 rosbridge WebSocket 訂閱 ROS topic，保存機器人與任務狀態快照 |
| `Server/Data/` | DbContext、migration、種子資料；說明見 `Server/Data/DATA.md` |
| `Server/appsettings*.json` | `ConnectionStrings:MediSync`、`TaskDispatch:Endpoint`、`RosBridge`、CORS 來源 |
| `Server.Tests/` | xUnit 單元、整合與資料庫測試 |
| `api.yml`、`api.md`、`socket.yml` | OpenAPI 規格、API 說明、WebSocket 介面文件；執行時 `GET /api.yml` 可取得規格 |

設定 `ConnectionStrings:MediSync` 時任務存在 PostgreSQL；未設定時（例如部分測試）只存在記憶體。Development 設定使用本機 Unix socket 的 `medisync` 資料庫，任務送到 `http://localhost:5050/api/hospital/tasks`，並以 `ws://localhost:9091` 連 rosbridge。

任務類型與地點（`PlaceController`、`TaskProfileLocations` 與 `config/task_profiles.yaml` 一致）：

| 任務類型 | 起點 | 終點 |
|----------|------|------|
| `waste_transport` 廢棄物運送 | 病房、門診、護理站、抽血區、X 光、超音波、心電圖、治療室 | `waste_return_2` |
| `clothes_collection` 衣物回收 | 病房 A/B、X 光、超音波、心電圖、治療室 | `clothes_return_2` |
| `specimen_delivery` 檢體運送 | 病房、門診、抽血區 | `lab` |
| `medication_delivery` 藥品配送 | `pharmacy` | 病房、門診、護理站 |
| `ward_service` 病房服務 | `nurse_station` | `ward_a_2`、`ward_b_2` |

---

### `ros2_ws/src/my_hospital_rmf/`

**ROS 2 Jazzy / Open-RMF** 醫院整合套件（ament_cmake），Python 節點經 `CMakeLists.txt` 安裝成可用 `ros2 run my_hospital_rmf <名稱>` 執行的程式。

#### 地圖與導航圖

| 路徑 | 來源 | 說明 |
|------|------|------|
| `maps/L1.building.yaml` | **手動用 Traffic Editor 編輯** | 場景結構、模型位置與導航圖 lane 的主要來源 |
| `maps/L1.world`、`models/`、`nav_graphs/{0,1}.yaml` | **由 `tools/gazebo/rebuild_l1_gazebo_scene.sh` 生成** | Gazebo 世界、建築模型與導航圖 |
| `maps/L1.sdf` | Gazebo 另存 | 由 `sync_gazebo_to_traffic_editor` 同步回 `L1.building.yaml` 與 `config/props.yaml` |
| `maps/L1_nav2*.yaml/png` | — | Nav2 使用的地圖 |
| `nav_graphs/0.yaml` | 生成 | Graph 0：機器人導航圖，供 fleet adapter 與路徑規劃 |
| `nav_graphs/1.yaml` | 生成 | Graph 1：前端 3D 場景中 Baymax、護士等人物的移動路線 |

> 不要直接修改生成檔。流程與指令見 `tools/README.md`、`nav_graphs/README.md`、`maps/maps.md`。前端再以 `npm run navigation:generate` 轉成 `frontend/public/generated/` 下的 JSON。

#### `config/`

| 檔案 | 說明 |
|------|------|
| `fleet_config.yaml` | RMF fleet `hospital_fleet`：速度、車體、電池、`hospital_robot_1`～`hospital_robot_7` 的起點與充電站 |
| `fleet_instances.yaml` | 七台機器人的類型、模型（`agibot_g1`）、Gazebo 生成位置與 RMF 起點 |
| `robot_profiles.yaml` | 機器人類型與能力：`clean`（廢棄物、衣物）、`medical`（檢體、藥品）、`ward`（藥品、病房服務） |
| `task_profiles.yaml` | 各任務類型需要的能力與允許的起點／終點 |
| `nav2_g1.yaml`、`g1_robot1_controllers.yaml`、`hospital_gz_bridge.yaml`、`cyclonedds_7robots.xml`、`props.yaml` | Nav2、ros2_control、Gazebo bridge、DDS 與場景道具設定 |

機隊組成：Clean 2 台（`hospital_robot_1`、`_2`）、Medical 2 台（`_3`、`_4`）、Ward 3 台（`_5`～`_7`）。

#### `launch/hospital.launch.py`

主要啟動檔，依時間分階段啟動整套系統：

| 階段 | 約略時間 | 內容 |
|------|----------|------|
| 1 | 5 s | Gazebo、G1 機隊與 ros2_control（`hospital_g1_fleet.launch.py`） |
| 2 | 70–80 s | 共用地圖（map_server）、Nav2 機隊（`g1_nav2_fleet.launch.py`） |
| 3 | 115 s | RMF traffic schedule、blockade、task dispatcher |
| 4 | 125 s | fleet manager、`hospital_fleet_adapter`、door supervisor、`hospital_fake_door_adapter`、`hospital_g1_navigation_bridge` |
| 5 | 135 s | `hospital_ppo_scheduler`、`hospital_ros_api_bridge`（:5050）、`hospital_rosbridge_ws_adapter`（:9090）、`rosbridge_websocket`（:9091）、RViz |

| 參數 | 預設值 | 用途 |
|------|--------|------|
| `use_sim_time` | `true` | 是否使用模擬時間 |
| `launch_gazebo` | `true` | 是否啟動 Gazebo |
| `launch_gazebo_gui` | `true` | `false` 時 Gazebo 只跑 server |
| `launch_rviz` | `true` | 是否啟動 RViz |
| `robots` | `all` | 啟動的 G1 數量，`all` 為全部 |
| `server_uri` | 空字串 | 選填的 RMF API Server URI |

PPO 排程器由 launch 以專案根目錄的 `.venv_rl/bin/python` 執行（需要 `sb3_contrib`），其他 ROS 節點使用系統 Python；`scripts/use-system-python.sh` 會在載入 ROS 前離開已啟用的 virtualenv。

#### `scripts/` — 節點

| 程式 | 說明 |
|------|------|
| `hospital_ros_api_bridge.py` | FastAPI :5050。`POST /api/hospital/tasks` 驗證任務後發布到 `/hospital_task_request`；`GET /api/hospital/robots`、`GET /api/health` |
| `hospital_ppo_scheduler.py` | 讀取 `/fleet_states` 建立 98 維 Observation 與 7 維 Action Mask，以正式模型 `experiments/fleet_sizing/results_rl/models/reward_confirm_nav2_sweep12_w40_a35_q15_i10_seed7101_200k/final_model.zip`（啟動時檢查 SHA-256）選擇機器人，發布 `/task_api_requests`、`/hospital_ppo_assignment`、`/hospital_task_status`；電量低於 25% 時安排充電 |
| `hospital_fleet_adapter.py` | 醫院 fleet adapter |
| `hospital_g1_navigation_bridge.py`、`navigation/` | 把 RMF 路徑交給各機器人的 Nav2 |
| `hospital_fake_door_adapter.py` | 模擬門控 |
| `hospital_rosbridge_ws_adapter.py` | ws :9090，以 rosbridge 格式推送 `/fleet_states` |
| `hospital_robot_registry.py`、`record_nav2_alignment.py`、`hospital_cleanup_gazebo_runtime.py` | 機器人名冊、Nav2 對齊紀錄、Gazebo 結束清理 |
| `hospital_fake_robot_state_publisher.py` | 舊的模擬機器人狀態發布器（`hospital.launch.py` 已不啟動） |
| `archive/hospital_ros_api_bridge_legacy.py` | 舊版 API bridge，僅供參考 |

---

## 預設 Port 對照

| 服務 | Port | 技術 |
|------|------|------|
| Vue 前端 | 5173 起（範例用 5174） | Vite dev server |
| .NET 後端 | 5100 | ASP.NET Core |
| ROS API Bridge | 5050 | FastAPI / uvicorn |
| Fleet State WebSocket | 9090 | `hospital_rosbridge_ws_adapter`（websockets） |
| rosbridge WebSocket | 9091 | `rosbridge_server` |

---

## 啟動順序

需要 ROS 2 Jazzy（含 Open-RMF、Nav2、Gazebo、rosbridge）、.NET 8 SDK、PostgreSQL 16、Node.js。

```bash
# 0. 取得 submodule 並編譯 ROS 2 套件
git submodule update --init
cd ros2_ws
source /opt/ros/jazzy/setup.bash
colcon build --symlink-install --packages-select my_hospital_rmf
source install/setup.bash

# 1. ROS 2 / RMF / Nav2 / Gazebo / PPO 排程器 / API bridge（一個指令）
ros2 launch my_hospital_rmf hospital.launch.py
#    不開 Gazebo、RViz：
ros2 launch my_hospital_rmf hospital.launch.py launch_gazebo:=false launch_rviz:=false
#    或使用 scripts/start_hospital.sh（載入 scripts/hospital_env.sh 的 ROS_DOMAIN_ID 與 CycloneDDS 設定，
#    清掉殘留程序後啟動）；停止用 scripts/stop_hospital.sh 或 scripts/stop-hospital-stack.sh，
#    檢查用 scripts/check_hospital.sh

# 2. 資料庫（第一次）
sudo -u postgres createuser --createdb "$USER"
createdb medisync
cd backend
dotnet tool restore
dotnet run --project Server -- --init-database

# 3. .NET 後端（http://localhost:5100）
cd backend && dotnet run --project Server

# 4. Vue 前端
cd frontend && npm install && npm run dev
```

`scripts/start_hospital.sh`、`check_hospital.sh`、`hospital_env.sh` 預設專案位於 `$HOME/clinical-multi-robot-collaboration-platform-system`。VNC 方式啟動見 `scripts/start-hospital-vnc.sh`。

測試：

```bash
cd backend && dotnet test
cd frontend && npm test
```

---

## 完整任務流程（以藥品配送為例）

```
護理人員在前端「任務派遣」填寫任務（類型 medication_delivery，起點 pharmacy，終點 ward_a_2）
  ↓ HTTP POST /api/v1/task
.NET 後端驗證地點、存入 PostgreSQL；到預定時間由背景排程派送
  ↓ HTTP POST http://localhost:5050/api/hospital/tasks
hospital_ros_api_bridge.py 驗證任務類型與能力，發布到 ROS
  ↓ /hospital_task_request（JSON 字串）
hospital_ppo_scheduler.py 依 /fleet_states 建立 Observation 與 Action Mask，
以 PPO 模型選出具備 medication_delivery 能力的機器人（Medical 或 Ward 類型）
  ↓ /task_api_requests（指定機器人的 RMF 任務）、/hospital_ppo_assignment
Open-RMF 規劃路徑並協調交通 → hospital_g1_navigation_bridge → Nav2 → Gazebo 中的 G1 移動
  ↓ /fleet_states、/hospital_task_status、/task_summaries
後端經 rosbridge（ws :9091）更新機器人與任務狀態
  ↓ HTTP API
前端任務排程與即時地圖顯示進度
```

實驗紀錄 `experiments/fleet_sizing/docs/07_system_integration/README.md` 註明：排程器部署已驗證，Gazebo 與前後端的端到端驗證仍待執行。

---

## 地圖 Waypoints（`nav_graphs/0.yaml`）

任務使用的地點（後端 `PlaceController`）：

| Waypoint | 位置 |
|----------|------|
| `charging_station_2` | 充電站 B |
| `ward_a_2`、`ward_b_2` | 病房 A、B |
| `consult_1_2`～`consult_3_2` | 門診 1～3 室 |
| `nurse_station` | 護理站 |
| `blood_draw` | 抽血區 |
| `x-ray` | X 光室 |
| `ultrasound_2` | 超音波室 |
| `ecg_2` | 心電圖室 |
| `therapy_room` | 治療室 |
| `waste_return_2` | 廢棄物回收區 |
| `clothes_return_2` | 衣物回收區 |
| `pharmacy` | 藥局 |
| `lab` | 檢驗室 |

導航圖另有 `parking_clean_*`、`parking_medical_*`、`parking_ward_*`（各類型機器人停靠點）、`*_door`（門口）與 `*_junction`（走道交叉點，路徑中繼點）。
