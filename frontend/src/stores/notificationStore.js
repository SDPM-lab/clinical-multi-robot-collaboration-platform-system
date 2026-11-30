import { readonly, ref } from 'vue'

const items = ref([])
const maxItems = 10
let storageKey = null
let nextId = 0

function save() {
  if (!storageKey) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(items.value))
  } catch {
    // Notifications remain available in memory if storage is unavailable.
  }
}

export const notificationStore = {
  items: readonly(items),
  setUser(userId) {
    const key = userId == null ? null : `medisync-notifications-v1:${userId}`
    if (key === storageKey) return
    storageKey = key
    items.value = []
    nextId = 0
    if (!key) return
    try {
      const stored = JSON.parse(localStorage.getItem(key))
      if (!Array.isArray(stored)) return
      items.value = stored.filter(item => Number.isSafeInteger(item?.id)).slice(0, maxItems)
      nextId = Math.max(0, ...items.value.map(item => item.id))
    } catch {
      // Start with an empty list if stored notifications cannot be read.
    }
  },
  add({ key, params = {}, text = '', type = 'info', taskTitle = null }) {
    items.value = [
      { id: ++nextId, key, params, text, type, taskTitle, timestamp: Date.now(), read: false },
      ...items.value,
    ].slice(0, maxItems)
    save()
  },
  markAllRead() {
    items.value.forEach(item => { item.read = true })
    save()
  },
  clear() {
    items.value = []
    save()
  },
}
