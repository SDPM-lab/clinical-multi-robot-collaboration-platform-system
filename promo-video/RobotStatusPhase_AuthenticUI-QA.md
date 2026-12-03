# Robot Status — Scroll Brake & Crash Zoom 驗收

Composition：`RobotStatusPhase-AuthenticUI`
規格：1920 × 1080、30 fps、330 幀、11 秒

畫面是掛載正式網站的 `RobotFleetView.vue`（透過 `adapters/robot-status-authentic/` 打包），3D 是正式的 Agibot GLB。正式 Vue 網站沒有修改。

## 時間軸

| 幀 | 內容 | 動態曲線 |
| --- | --- | --- |
| 4–44 | 真實 Robot List 以 1.23→1.56 倍、輕微 3D 透視進場 | ease-out |
| 44–118 | 卡片捲動，煞停在 W02 | `bezier(.4,0,.25,1)`：加速後長尾減速，無過衝 |
| 118–127 | W02 的選取狀態逐幀漸亮（與網站 `.is-active` 同色） | smoothstep |
| 96–132 | 透視角度歸零 | smoothstep |
| 128–136 | 預備回拉 3.5% | smoothstep |
| 136–144 | Crash Zoom：目標鎖定，W02 卡片推到畫面寬度 62%，文字完整 | `bezier(.65,0,.25,1)`：急加速、短促撞停 |
| 144–154 | 縮圖飛離卡片，落到 3D 機器人投影的位置與高度 | `bezier(.45,0,.2,1)` |
| 150–156 | 3D 進場，與縮圖疊化（Match Cut），3D 以縮圖相同視角切入 | ease-out |
| 150–236 | 機器人轉到網站預設視角，減速停穩 | cubic ease-out |
| 182–218 | 列表回到網站原本的左欄位置 | smoothstep |
| 205–244 | Battery、Temperature 錯峰位移淡入 | cubic ease-out |
| 221–260 | 黃色 Robot information 垂直展開 | cubic ease-out |
| 262–329 | 定格 2.3 秒 | — |

## 規格對照

1. **移除滑鼠**：沒有游標、點擊漣漪或 hover，保留網站原本的選取樣式。
2. **捲動經過七台**：C01、C02、M01、M02、W01、W02 完整經過，煞停時 W03 露出一半。
3. **搜尋列與篩選固定**：卡片在列表自己的裁切框內位移，搜尋列與篩選的位置每一幀都不變。
4. **精準停在 W02**：停點依 W02 的排版位置計算，卡片完整可見，沒有彈跳。
5. **高速時文字可讀**：最快每幀約 18 px（畫面上），小於約 22 px 的文字高度。
6. **Crash Zoom 只用一次**：目標鎖定在 W02 中心，沒有震動、閃光或縮放跳回。
7. **Match Cut 用高解析素材**：縮圖用原始 1037×1383 圖檔，不會糊。縮圖的輪廓高度與中心，對齊 three.js 即時投影的 3D 機器人；3D 以相同角度（+0.24π）切入後轉正。最後畫面是真正的 3D 模型，不會停在縮圖上。
8. **最後畫面**：大型 Agibot、Battery 48%、Temperature、完整黃色 Robot information、Structure 按鈕都在，全部是網站元件。
9. **沒有頓點或跳幀**：330 幀逐幀變化量掃描，沒有孤立尖峰；定格段最大變化量 0.003。

## 驗證方式

- 在無頭 Chrome（CDP）中逐幀讀取捲動量、卡片位置與 3D 投影。
- 用 Remotion 渲染的靜態圖與成片目視檢查。
- 在使用者的 Remotion Studio（port 3000）載入 composition，跳到 f100、f143、f329 截圖確認。

## 修正過的問題

- **Codex 版本的錯誤**：
  - 捲到最大值，目標卡片被列表下緣切掉一半。
  - C01 卡片被設成透明背景。
  - 推近只有 1.44 倍。
  - 3D 從遠處的小機器人推近，不是 Match Cut。
- **原生捲動畫錯位置**：Remotion 截圖時，原生 `scrollTop` 在高倍率下畫面比 DOM 慢約 50 px。改用 `translateY` 位移卡片，同時解決整數像素造成的尾段頓挫。
- **3D 投影第一次算錯**：three.js 的 `project()` 會用到上一次渲染時的相機矩陣，導致 Studio 拖曳或平行渲染時，第一幀的投影錯誤。已在投影前先更新相機矩陣。
- **手動 class 被 Vue 覆蓋**：選取樣式改用 `data-film-target` 屬性。
- **捲軸停在頂端**：拍攝模式隱藏原生捲軸，因為內容改用位移捲動後，捲軸不會跟著動。
- **旁白被打包刪除**：打包會清空 `public/robot-status-authentic-ui/`，旁白已搬到 `public/robot-status-authentic-voice/`。

## 限制

正式網站目前把馬達溫度寫死為空值（`RobotFleetView.vue` 的 `motorTemperature: null`），所以 Temperature 顯示「—」。這是網站本身的資料，沒有修改。

## 重新產生

```
node adapters/robot-status-authentic/build.mjs
npx remotion render src/index.ts RobotStatusPhase-AuthenticUI out/RobotStatusPhase_AuthenticUI.mp4 --gl=swangle
```

Codex 的舊版保留在 `out/RobotStatusPhase_AuthenticUI-codex.mp4`。
