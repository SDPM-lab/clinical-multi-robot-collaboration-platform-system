<script setup>
import { computed, onMounted } from 'vue'
import { useCountUp } from '@/composables/useCountUp.js'
import { t } from '@/i18n/index.js'
const props = defineProps({ robots: { type: Array, default: null } })
const known = computed(() => Array.isArray(props.robots) && props.robots.every(robot => ['connected', 'connecting', 'disconnected'].includes(robot.connectionState)))
const connected = computed(() => known.value ? props.robots.filter(robot => robot.connectionState === 'connected').length : null)
// all: every robot online; partial: some offline; none: no robot online.
const level = computed(() => !known.value || !props.robots.length ? null
  : connected.value === props.robots.length ? 'all' : connected.value === 0 ? 'none' : 'partial')
const { displayed, restart } = useCountUp(() => connected.value, { duration: 500 })
onMounted(restart)
</script>
<template>
  <section class="connectivity-panel overview-tool-panel" :aria-label="t('robotStatus.connection')" :data-level="level">
    <h2>{{ t('dashboard.robotConnection') }}</h2>
    <div class="connection-count" :aria-label="known ? `${connected} / ${robots.length}` : t('common.unavailable')"><strong>{{ known ? displayed : '—' }}</strong><span v-if="robots">/ {{ robots.length }}</span></div>
    <p aria-live="polite">{{ known ? t('dashboard.robotsConnected', { count: connected }) : t('common.unavailable') }}</p>
  </section>
</template>
<style scoped>
.connectivity-panel{display:grid;grid-template-rows:auto minmax(0,1fr) auto;align-items:center;justify-items:center;min-height:0;padding:12px 14px;gap:6px}h2{justify-self:start;margin:0;font-size:13px;font-weight:500}.connection-count{display:flex;align-items:baseline;gap:8px;font-variant-numeric:tabular-nums}.connection-count strong{color:var(--theme-primary);font-size:clamp(25px,3vw,38px);font-weight:400}.connection-count span{color:var(--text-secondary);font-size:20px;font-weight:400}p{margin:0;font-size:11px;color:var(--text-secondary)}
h2{display:flex;align-items:center;gap:7px}h2 svg{flex:none;color:var(--theme-primary)}
.connection-count strong{transition:color .4s ease}
.connectivity-panel[data-level=partial] .connection-count strong{color:var(--semantic-warning)}
.connectivity-panel[data-level=none] .connection-count strong{color:var(--semantic-error)}
</style>
