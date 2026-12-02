<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import ClinicOverviewScene from '@/components/scene/ClinicOverviewScene.vue'
import F1SpeedGauge from '@/components/overview/F1SpeedGauge.vue'
import FloorSelector from '@/components/overview/FloorSelector.vue'
import OverviewCalendar from '@/components/overview/OverviewCalendar.vue'
import { useOverviewBatteryHistory } from '@/composables/useOverviewBatteryHistory.js'
import NetworkStatusPanel from '@/components/overview/NetworkStatusPanel.vue'
import RobotConnectionPanel from '@/components/overview/RobotConnectionPanel.vue'
import BuildingTrendPanel from '@/components/overview/BuildingTrendPanel.vue'
import FloorRobotStatusPanel from '@/components/overview/FloorRobotStatusPanel.vue'
import { createFloorRobotStatus, normalizeFloor, robotIds } from '@/data/overviewStatusData.js'
import TaskProgressTimeline from '@/components/overview/TaskProgressTimeline.vue'
import { dashboardSnapshot } from '@/data/dashboardSnapshot.js'
import { hourlyObservedBatteryHistory, readObservedBatteryHistory, saveObservedBatteryHistory } from '@/data/dashboardBatteryHistory.js'
import { taskApi } from '@/services/taskApi.js'
import { notificationStore } from '@/stores/notificationStore.js'
import { TOAST_DURATION_MS } from '@/config/notifications.js'
import { NAVIGATION_ASSETS } from '@/config/sceneAssets.js'
import { locale, t } from '@/i18n/index.js'
import {
  cloneDefaultOverviewCameraPreset,
  cloneDefaultOverviewModelPreset,
  readOverviewCameraPreset,
  readOverviewModelPreset,
  storeOverviewCameraPreset,
  storeOverviewModelPreset,
} from '@/three/clinicOverviewPresets.js'

defineProps({ theme: { type: String, default: 'light' } })
defineEmits(['open-history'])
const params = new URLSearchParams(window.location.search)
const cameraDebugEnabled = params.get('cameraDebug') === '1'
const modelDebugEnabled = params.get('modelDebug') === '1'
const debugEnabled = cameraDebugEnabled || modelDebugEnabled
const sceneRef = ref(null)
const activeFloor = ref('all')
const liveData = ref(null)
const robotSnapshot = ref(null)
const loadError = ref('')
const lastDataRefresh = ref(null)
const refreshingData = ref(false)
const now = ref(Date.now())
const telemetryStaleAfterMs = 15_000
let pollTimer
let graph = null
const reachedTaskSources = new Set()
const refresh = async () => {
  now.value = Date.now()
  if (refreshingData.value) return
  refreshingData.value = true
  try {
    const [snapshot, records] = await Promise.allSettled([taskApi.getRobotSnapshot(), taskApi.getTaskRecords()])
    robotSnapshot.value = snapshot.status === 'fulfilled' ? snapshot.value : null
    if (snapshot.status === 'rejected') throw snapshot.reason
    if (records.status === 'rejected') throw records.reason
    liveData.value = dashboardSnapshot(snapshot.value, records.value, graph, new Date(), reachedTaskSources)
    lastDataRefresh.value = new Date()
    loadError.value = ''
  } catch (error) { loadError.value = error.message || '資料讀取失敗' }
  finally { refreshingData.value = false }
}
const dashboardDataStatus = computed(() => {
  if (loadError.value) return { state: 'stale', message: t('dashboard.dataStale') }
  if (!lastDataRefresh.value) return { state: 'loading', message: t('dashboard.dataLoading') }
  const localeTag = locale.value === 'en' ? 'en-US' : 'zh-TW'
  const time = new Intl.DateTimeFormat(localeTag, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(lastDataRefresh.value)
  return { state: 'fresh', message: t('dashboard.dataUpdated', { time }) }
})
onMounted(async () => {
  try { const response = await fetch(NAVIGATION_ASSETS.graph0); if (response.ok) graph = await response.json() } catch { /* Route list stays unavailable. */ }
  await refresh()
  pollTimer = window.setInterval(refresh, 5000)
  progressRotateTimer = window.setInterval(rotateTaskProgress, PROGRESS_ROTATE_MS)
})
const bottomPanelMode = computed(() => activeFloor.value === 'all' ? 'building-trend' : 'floor-realtime')
const selectedFloorId = computed(() => normalizeFloor(activeFloor.value))
const networkStatus = computed(() => robotSnapshot.value?.connection?.status)
const robotConnected = robot => {
  const lastUpdate = Date.parse(robot.lastUpdate)
  return networkStatus.value === 'connected' && robot.hasTelemetry === true
    && robot.status !== '離線' && Number.isFinite(lastUpdate)
    && now.value - lastUpdate <= telemetryStaleAfterMs
}
const floorRobotStatus = computed(() => createFloorRobotStatus((liveData.value?.robots || []).map(robot => ({ ...robot,
  battery: robotConnected(robot) ? robot.battery : null,
  updatedAt: robotConnected(robot) ? robot.lastUpdate : null,
  activeTaskId: liveData.value?.tasks.find(task => task.robotId === robot.id && task.status === 'executing')?.id,
})), liveData.value?.tasks || []))
const rollingHistory = useOverviewBatteryHistory(floorRobotStatus)
const observedBatteryHistory = ref(readObservedBatteryHistory())
watch(rollingHistory, history => {
  observedBatteryHistory.value = hourlyObservedBatteryHistory(history, robotIds, observedBatteryHistory.value)
  saveObservedBatteryHistory(observedBatteryHistory.value)
}, { immediate: true })
const connectionRobots = computed(() => robotSnapshot.value?.robots?.map(robot => ({
  connectionState: robotConnected(robot) ? 'connected' : 'disconnected',
})) ?? null)
const connectionToasts = ref([])
const connectionToast = computed(() => connectionToasts.value[0])
let connectionToastTimer
let lastConnectedCount
let lastNetworkStatus

function dismissConnectionToast() {
  window.clearTimeout(connectionToastTimer)
  connectionToasts.value.shift()
  if (connectionToasts.value.length) {
    connectionToastTimer = window.setTimeout(dismissConnectionToast, TOAST_DURATION_MS)
  }
}

function notifyConnection(notification) {
  notificationStore.add(notification)
  connectionToasts.value.push(notification)
  if (connectionToasts.value.length === 1) {
    connectionToastTimer = window.setTimeout(dismissConnectionToast, TOAST_DURATION_MS)
  }
}

watch(networkStatus, status => {
  if (status !== 'connected' && status !== 'disconnected') return
  const previous = lastNetworkStatus ?? 'connected'
  lastNetworkStatus = status
  if (status === previous) return

  const reconnected = status === 'connected'
  notifyConnection({
    key: reconnected ? 'dashboard.rosReconnected' : 'dashboard.rosDisconnected',
    type: reconnected ? 'success' : 'error',
  })
})

watch(connectionRobots, robots => {
  if (!robots?.length) return
  const connected = robots.filter(robot => robot.connectionState === 'connected').length
  const previous = lastConnectedCount ?? robots.length
  lastConnectedCount = connected
  if (connected === previous) return

  const type = connected < previous ? 'error' : 'success'
  const key = type === 'error' ? 'dashboard.fleetDisconnected' : 'dashboard.fleetReconnected'
  notifyConnection({ key, type, params: { count: Math.abs(connected - previous) } })
})
const floorAnchors = ref({})
const interactionTarget = ref(modelDebugEnabled && !cameraDebugEnabled ? 'model' : 'camera')
const selectedCompletion = computed(() => activeFloor.value === 'all' ? ['floor1','floor2','floor3'].map((id,index) => ({ id, label: t('dashboard.floor', { number: index + 1 }), percentage: index === 0 ? liveData.value?.completion.percentage : null })) : ({ label: t('dashboard.floor', { number: activeFloor.value }), ...(String(activeFloor.value) === '1' ? liveData.value?.completion : {completed:0,total:0,percentage:null}) }))

const buildingCompletion = computed(() => {
  return liveData.value?.completion || { completed: 0, total: 0, percentage: null }
})
const gaugeCompletion = computed(() => activeFloor.value === 'all' ? buildingCompletion.value : selectedCompletion.value)

const dailySchedules = computed(() => liveData.value?.calendarDates || [])
const selectedDate = ref(new Date().toLocaleDateString('sv-SE'))
const selectedRobot = ref('C01')
const taskProgressByRobot = computed(() => liveData.value?.progressByRobot || {})
// Robots with a task, running first then by priority. Task progress shows the
// first one and cycles through the rest; picking a robot pauses the cycle.
const progressRotation = computed(() => liveData.value?.progressRotation || [])
const PROGRESS_ROTATE_MS = 5000
const PROGRESS_MANUAL_HOLD_MS = 10000
let progressRotateTimer
let progressHeldUntil = 0
let initializedRobotSelection = false
watch(taskProgressByRobot, progress => {
  if (initializedRobotSelection || !Object.keys(progress).length) return
  selectedRobot.value = progressRotation.value[0] || Object.keys(progress)[0]
  initializedRobotSelection = true
})
watch(progressRotation, (rotation, previous) => {
  // A robot that just got a task is shown first, unless the user picked one.
  if (Date.now() < progressHeldUntil || !rotation.length) return
  if (!rotation.includes(selectedRobot.value) || rotation[0] !== previous?.[0]) selectedRobot.value = rotation[0]
})
function rotateTaskProgress() {
  const rotation = progressRotation.value
  if (Date.now() < progressHeldUntil || rotation.length < 2) return
  const index = rotation.indexOf(selectedRobot.value)
  selectedRobot.value = rotation[(index + 1) % rotation.length]
}
function chooseProgressRobot(robotId) {
  selectedRobot.value = robotId
  progressHeldUntil = Date.now() + PROGRESS_MANUAL_HOLD_MS
}

const modelPreset = reactive((debugEnabled && readOverviewModelPreset()) || cloneDefaultOverviewModelPreset())
const initialModelPreset = JSON.parse(JSON.stringify(modelPreset))
const cameraPreset = reactive((debugEnabled && readOverviewCameraPreset()) || cloneDefaultOverviewCameraPreset())
const copyStatus = ref('')
let modelSaveTimer
let copyStatusTimer

const setCameraState = (preset) => {
  if (activeFloor.value !== 'all') return
  Object.assign(cameraPreset.position, preset.position)
  Object.assign(cameraPreset.target, preset.target)
}
const combinedPreset = () => ({
  model: {
    positionX: Number(modelPreset.position.x), positionY: Number(modelPreset.position.y), positionZ: Number(modelPreset.position.z),
    scale: Number(modelPreset.scale), rotationY: Number(modelPreset.rotation.y),
  },
  camera: { position: { ...cameraPreset.position }, target: { ...cameraPreset.target } },
})
const persistAndLogPreset = () => {
  try { storeOverviewCameraPreset(cameraPreset); storeOverviewModelPreset(modelPreset) } catch { /* Browser storage is optional. */ }
  console.info('[Overview preset]', JSON.stringify(combinedPreset(), null, 2))
}
const saveCameraPreset = (preset = cameraPreset) => {
  setCameraState(preset)
  persistAndLogPreset()
}
const scheduleModelSave = () => {
  if (!modelDebugEnabled) return
  clearTimeout(modelSaveTimer)
  modelSaveTimer = window.setTimeout(() => {
    persistAndLogPreset()
  }, 280)
}
watch(modelPreset, scheduleModelSave, { deep: true })

const applyModelPreset = (preset) => {
  Object.assign(modelPreset.position, preset.position)
  Object.assign(modelPreset.rotation, preset.rotation)
  modelPreset.scale = preset.scale
}
const resetCameraPreset = () => { activeFloor.value = 'all'; setCameraState(cloneDefaultOverviewCameraPreset()); persistAndLogPreset(); showStatus('相機已重設') }
watch(activeFloor, floor => { if (floor === 'all') applyModelPreset(initialModelPreset) })
const resetModelPreset = () => { activeFloor.value = 'all'; sceneRef.value?.resetModel(); applyModelPreset(initialModelPreset); showStatus('模型已重設') }
const showStatus = (message) => {
  copyStatus.value = message
  clearTimeout(copyStatusTimer)
  copyStatusTimer = window.setTimeout(() => { copyStatus.value = '' }, 1500)
}
const copyActivePreset = async () => {
  try { await navigator.clipboard.writeText(JSON.stringify(combinedPreset(), null, 2)); showStatus('已複製') }
  catch { showStatus('無法存取剪貼簿') }
}
const savePreset = () => { persistAndLogPreset(); showStatus('已保存') }
onBeforeUnmount(() => { clearInterval(progressRotateTimer); clearTimeout(connectionToastTimer); clearInterval(pollTimer); clearTimeout(modelSaveTimer); clearTimeout(copyStatusTimer) })
</script>

<template>
  <section class="clinic-overview-dashboard" :aria-label="t('dashboard.overview')">
    <div class="clinic-building-stage">
      <ClinicOverviewScene ref="sceneRef" :active-floor="activeFloor" :theme="theme" :camera-debug="cameraDebugEnabled" :model-debug="modelDebugEnabled" :interaction-target="interactionTarget" :camera-preset="cameraPreset" :model-preset="modelPreset" @update:model-preset="applyModelPreset" @camera-change="setCameraState" @camera-preset-change="saveCameraPreset" @model-interaction-end="scheduleModelSave" @floor-anchors="floorAnchors = $event" />
    </div>

    <aside class="completion-panel completion-border-shell overview-tool-panel dashboard-panel-enter" :data-panel-theme="theme">
      <div class="completion-panel-content">
        <header class="completion-header"><h2>今日完成率</h2></header>
        <F1SpeedGauge :value="gaugeCompletion?.percentage" :label="activeFloor === 'all' ? t('dashboard.buildingCompletion') : selectedCompletion.label" />
        <div v-if="activeFloor === 'all'" class="completion-summary">
          <div v-for="floor in selectedCompletion" :key="floor.id"><span>{{ floor.label }}</span><strong>{{ floor.percentage == null ? '—' : `${floor.percentage}%` }}</strong></div>
        </div>
        <div v-else class="completion-summary floor-task-summary">
          <div><span>{{ selectedCompletion.label }}</span><strong>{{ selectedCompletion.percentage == null ? '—' : `${selectedCompletion.percentage}%` }}</strong></div>
          <div><span>完成 / 總任務</span><strong>{{ selectedCompletion.percentage == null ? '—' : `${selectedCompletion.completed} / ${selectedCompletion.total}` }}</strong></div>
        </div>
      </div>
    </aside>

    <FloorSelector v-model="activeFloor" class="clinic-floor-control" :anchors="floorAnchors" />

    <div class="right-information-stack">
      <div class="dashboard-data-status" :data-state="dashboardDataStatus.state" role="status" aria-live="polite">
        <span>{{ dashboardDataStatus.message }}</span>
        <button v-if="loadError" type="button" @click="refresh">{{ t('common.retry') }}</button>
      </div>
      <OverviewCalendar v-model="selectedDate" :dates="dailySchedules" @view-all="$emit('open-history')" />
      <TaskProgressTimeline :model-value="selectedRobot" :progress-by-robot="taskProgressByRobot" @update:model-value="chooseProgressRobot" />
    </div>

    <aside class="clinic-robot-status bottom-status-panel dashboard-panel-enter" :data-mode="bottomPanelMode">
      <div v-if="bottomPanelMode === 'building-trend'" class="overview-connectivity">
        <NetworkStatusPanel :status="networkStatus" />
        <RobotConnectionPanel :robots="connectionRobots" />
      </div>
      <div class="overview-bottom-main overview-tool-panel">
      <Transition name="bottom-panel-switch" mode="out-in">
        <BuildingTrendPanel v-if="bottomPanelMode === 'building-trend'" key="building-trend" :history="observedBatteryHistory" />
        <FloorRobotStatusPanel v-else :key="selectedFloorId" :floor="selectedFloorId" :history="[]" :rolling-history="rollingHistory[selectedFloorId]" :robots="floorRobotStatus[selectedFloorId]" />
      </Transition>
      </div>
    </aside>

    <Teleport to="body">
      <Transition name="connection-toast">
        <div v-if="connectionToast" class="connection-toast" :data-type="connectionToast.type"
          :role="connectionToast.type === 'error' ? 'alert' : 'status'">
          {{ t(connectionToast.key, connectionToast.params) }}
          <button type="button" :aria-label="t('dispatch.closeNotification')" @click="dismissConnectionToast">×</button>
        </div>
      </Transition>
    </Teleport>

    <aside v-if="debugEnabled" class="overview-debug-panel">
      <header><strong>Overview 調整</strong><span>{{ copyStatus }}</span></header>
      <div v-if="cameraDebugEnabled && modelDebugEnabled" class="debug-target-switch"><button type="button" :class="{ active: interactionTarget === 'camera' }" @click="interactionTarget = 'camera'">操作相機</button><button type="button" :class="{ active: interactionTarget === 'model' }" @click="interactionTarget = 'model'">操作模型</button></div>
      <p>{{ interactionTarget === 'camera' ? '拖曳旋轉 · 右鍵平移 · 滾輪縮放' : '拖曳平移 · Shift 拖曳高度 · Alt＋左鍵或右鍵旋轉 · 滾輪縮放' }}</p>
      <footer><button type="button" @click="copyActivePreset">Copy preset</button><button type="button" @click="resetModelPreset">Reset model</button><button type="button" @click="resetCameraPreset">Reset camera</button><button type="button" @click="savePreset">Save preset</button></footer>
    </aside>
  </section>
</template>

<style scoped>
@property --completion-border-angle{syntax:'<angle>';inherits:false;initial-value:0deg}
.clinic-overview-dashboard{--overview-text:var(--text-primary);--overview-muted:var(--text-secondary);--overview-border:var(--info-divider);--overview-divider:var(--info-divider);--overview-orange:var(--overview-accent-text);--overview-rail-width:clamp(310px,22vw,350px);position:absolute;z-index:3;inset:0;height:100%;min-height:0;overflow:hidden;background:transparent;color:var(--overview-text);font-size:var(--font-body);line-height:1.35}
.connection-toast {
  position: fixed;
  z-index: 80;
  top: 78px;
  right: 28px;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: min(360px, calc(100vw - 56px));
  padding: 12px 16px;
  border: 1px solid #b5d9c1;
  border-radius: 8px;
  background: #eaf7ee;
  color: #265d40;
  box-shadow: 0 8px 28px #366c4820;
  font-size: 13px;
}
.connection-toast[data-type="error"] {
  border-color: #efb9bf;
  background: #fff0f0;
  color: #873d43;
  box-shadow: 0 8px 28px #ab4b5520;
}
.connection-toast button { border: 0; background: none; color: inherit; cursor: pointer; }
.connection-toast-enter-active,.connection-toast-leave-active { transition: opacity .2s; }
.connection-toast-enter-from,.connection-toast-leave-to { opacity: 0; }
@media(prefers-reduced-motion:reduce) {
  .connection-toast-enter-active,.connection-toast-leave-active { transition: none; }
}
.dashboard-data-status{position:relative;z-index:7;display:flex;box-sizing:border-box;align-items:center;justify-content:flex-end;gap:10px;width:100%;min-height:30px;padding:4px 0;color:var(--text-secondary);font-size:11px;text-align:right;background:transparent;border:0;box-shadow:none;backdrop-filter:none}.dashboard-data-status[data-state=fresh]{color:var(--text-secondary)}.dashboard-data-status[data-state=stale]{color:var(--semantic-error)}.dashboard-data-status button{padding:2px 7px;color:inherit;font:inherit;background:transparent;border:1px solid currentColor;border-radius:5px;cursor:pointer}
.clinic-building-stage{position:absolute;inset:0;background:transparent}
.completion-panel{--panel-delay:100ms;--overview-panel-background:linear-gradient(160deg,#fff8df 0%,#fff1bd 58%,#f7e7a5 100%);--overview-panel-backdrop:none;position:absolute;z-index:6;isolation:isolate;top:142px;left:22px;width:298px;height:286px;scale:1.14;transform-origin:top left;border-radius:4px;padding:12px 22px 20px;overflow:hidden;color:var(--text-primary)}
.completion-panel[data-panel-theme="dark"]{--overview-panel-background:linear-gradient(160deg,#654d46 0%,#5b453f 68%,#55423d 100%)}
.completion-border-shell::before{display:none}.completion-panel-content{position:relative;z-index:1;display:grid;width:100%;height:100%;grid-template-rows:26px 164px 42px;row-gap:8px;align-content:start;justify-items:center}@keyframes completion-border-flow{to{--completion-border-angle:360deg}}@keyframes completion-glass-shimmer{0%,20%{opacity:0;transform:translateX(-38%) rotate(4deg)}38%{opacity:.8}64%{opacity:.42}84%,100%{opacity:0;transform:translateX(38%) rotate(4deg)}}
.completion-panel,.bottom-status-panel{animation-fill-mode:backwards}
.completion-header h2{display:flex;align-items:center;gap:7px}.completion-header{display:flex;width:100%;align-items:center;justify-content:flex-start}.completion-header h2{margin:0;color:var(--text-primary);font-size:var(--font-panel-title);font-weight:var(--info-title-weight);letter-spacing:var(--info-title-spacing)}.completion-header span{display:flex;align-items:center;gap:5px;color:var(--text-muted);font-size:8px;letter-spacing:.14em}.completion-header i{width:5px;height:5px;background:var(--overview-yellow-text);border-radius:50%;box-shadow:0 0 7px rgba(var(--overview-yellow-rgb),.45);animation:completion-live-pulse 1.8s ease-in-out infinite}.completion-summary{display:grid;grid-template-columns:repeat(3,1fr);width:100%;text-align:center}.completion-summary>div{display:grid;gap:6px;animation:dashboard-fade 300ms ease calc(1300ms + (var(--floor-index,0) * 130ms)) both}.completion-summary>div:nth-child(2){--floor-index:1;border-inline:1px solid var(--overview-divider)}.completion-summary>div:nth-child(3){--floor-index:2}.completion-summary span{color:var(--text-secondary);font-size:11px}.completion-summary strong{color:var(--text-primary);font-size:14px;font-weight:500;font-variant-numeric:tabular-nums}.floor-task-summary{grid-template-columns:repeat(2,1fr)}@keyframes completion-live-pulse{0%,100%{opacity:.42;transform:scale(.82)}50%{opacity:1;transform:scale(1.12)}}
.clinic-floor-control{position:absolute;z-index:5;inset:0}
.right-information-stack{position:absolute;z-index:6;top:90px;right:22px;bottom:18px;display:grid;width:var(--overview-rail-width);min-height:0;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1.15fr) minmax(210px,.75fr);gap:10px}
.clinic-robot-status{position:absolute;z-index:6;left:20px;right:calc(var(--overview-rail-width) + 36px);top:auto;bottom:18px;width:auto;height:max(210px,calc(39.47368vh - 62.37px));min-height:0}
.overview-debug-panel{position:absolute;z-index:30;top:76px;left:360px;display:grid;width:348px;gap:10px;padding:13px;color:var(--overview-text);background:var(--info-background);border:var(--info-border);border-radius:var(--info-radius);box-shadow:var(--info-shadow);backdrop-filter:var(--info-backdrop)}.overview-debug-panel header{display:flex;justify-content:space-between;font-size:13px}.overview-debug-panel header span{color:var(--overview-orange);font-size:11px}.debug-target-switch{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;background:rgba(91,98,94,.08);border-radius:6px}.debug-target-switch button{height:28px;background:transparent;border:0;border-radius:4px;cursor:pointer}.debug-target-switch button.active{background:#fff;box-shadow:0 2px 7px rgba(20,24,28,.08)}fieldset{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:0;padding:7px;border:1px solid var(--overview-border);border-radius:6px}legend{padding:0 5px;color:var(--overview-muted);font-size:10px}.overview-debug-panel label{display:grid;gap:3px;color:var(--overview-muted);font-size:9px}.overview-debug-panel input{width:100%;height:29px;padding:0 6px;color:var(--overview-text);font-size:11px;background:rgba(255,255,255,.7);border:1px solid var(--overview-border);border-radius:4px}.scale-input{grid-template-columns:50px 1fr;align-items:center}.overview-debug-panel>p{margin:0;color:var(--overview-muted);font-size:10px}.overview-debug-panel footer{display:flex;gap:5px}.overview-debug-panel footer button{flex:1;min-height:29px;padding:4px;color:var(--overview-text);font-size:10px;background:rgba(255,255,255,.7);border:1px solid var(--overview-border);border-radius:4px;cursor:pointer}
.bottom-status-panel{--panel-delay:520ms;isolation:isolate;display:grid;grid-template-columns:minmax(150px,20%) minmax(0,1fr);gap:12px;overflow:visible}.bottom-status-panel[data-mode="floor-realtime"]{grid-template-columns:minmax(0,1fr)}.overview-connectivity{display:grid;grid-template-rows:repeat(2,minmax(0,1fr));gap:12px;min-height:0}.overview-bottom-main{min-width:0;min-height:0;overflow:hidden}.bottom-status-panel>*{position:relative;z-index:1}.bottom-panel-switch-enter-active,.bottom-panel-switch-leave-active{transition:opacity 150ms ease,transform 150ms ease}.bottom-panel-switch-enter-from,.bottom-panel-switch-leave-to{opacity:0;transform:translateY(4px)}
@media(prefers-reduced-motion:reduce){.completion-border-shell::before,.completion-header i{animation:none}.completion-border-shell::before{--completion-border-angle:110deg}}
@media(min-width:761px) and (max-width:1200px){.clinic-overview-dashboard{--overview-rail-width:260px}.completion-panel{scale:.85}}
/* Short screens scroll the dashboard instead of overlapping the completion panel. */
@media(max-height:660px){.clinic-overview-dashboard{overflow-y:auto}.clinic-robot-status{top:444px;bottom:auto;height:240px}.right-information-stack{bottom:auto;height:584px}}
@media(min-width:761px) and (max-width:1100px) and (max-height:660px) and (orientation:landscape){.clinic-overview-dashboard{overflow:hidden}.clinic-robot-status{top:auto;bottom:12px;height:170px}.right-information-stack{bottom:12px;height:auto}}
@media(max-width:760px){
  .clinic-overview-dashboard{display:flex;flex-direction:column;overflow-y:auto;padding:0 16px 16px}
  .clinic-robot-status{position:relative;inset:auto;order:2;flex:0 0 auto;height:auto;margin-top:444px;grid-template-columns:minmax(0,1fr);min-height:660px}
  .overview-connectivity{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:140px}
  .overview-bottom-main{min-height:500px}
  .right-information-stack{position:relative;inset:auto;order:3;flex:0 0 600px;width:100%;margin-top:16px}
}
@media(max-width:380px){.completion-panel{scale:.87}}
</style>
