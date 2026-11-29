# MediSync Ecosystem Finale V4 頁面素材與層次配置

全部為完整網站頁面，沒有單獨放大的 UI 局部（電池、統計卡、優先級按鈕等都留在原頁面結構內）。

## 五個主要頁面

| 頁面 | 素材 | 層 |
| --- | --- | --- |
| Schedule History | `medisync-ecosystem-finale-v2/history.png`（Phase 6 末幀） | 前景，起始全螢幕 |
| Live Map | `medisync-ecosystem-finale-v2/live-map-content.png`，套上原站導覽列 | 前景 |
| Robot Status | `medisync-ecosystem-finale-v2/robot.png`（Phase 5 V14 末幀） | 前景 |
| Dashboard | `dashboard-v3/native-overview.png` | 中景 |
| Task Dispatch | `task-creation/route-base.png`（路線預覽狀態） | 中景 |

## 三個延伸頁面（同一網站的不同狀態）

| 頁面 | 素材 | 層 |
| --- | --- | --- |
| Dashboard 寬版工作區 | `dashboard-v4/native-hero.png` | 遠景 |
| Task Dispatch 排程完成狀態 | `task-creation/success-base.png` | 遠景 |
| Robot Status 車隊工作區 | `robot-status-phase-v9/native-page.png` | 遠景 |

## 層次運動

| 層 | 寬度 | 開始流動 | 速度（px/幀） | 深度 translateZ | 開始匯聚 |
| --- | --- | --- | --- | --- | --- |
| 遠景 | 460–516 | f74 | 1.07 | −90 | f127 起 |
| 中景 | 590–651 | f64 | 1.84 | −18 | f135 起 |
| 前景 | 701–744 | f56 | 2.72 | +39 | f143 起 |

所有頁面朝同一方向（向上、略偏右）移動，三層速度不同形成視差。每頁使用相同的 perspective(2250px)，左側頁面 rotateY +7°、右側 −7°，rotateX 6°。匯聚時遠景先轉向，中景、前景依序接續，各頁沿不同的三次 Bezier 曲線飛向 Logo 上的各自落點，透視角度同時歸零。
