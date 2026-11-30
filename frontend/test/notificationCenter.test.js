import { afterEach, describe, expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import NotificationCenter from '@/components/NotificationCenter.vue'
import { notificationStore } from '@/stores/notificationStore.js'
import { setLocale } from '@/i18n/index.js'

afterEach(() => { notificationStore.clear(); setLocale('zh-TW') })
describe('notification center', () => {
  it('keeps task messages after their toast disappears and translates them on language change', async () => {
    notificationStore.add({ key: 'dispatch.created', params: { id: 'T0001' }, taskTitle: '藥品配送', type: 'success' })
    const wrapper = mount(NotificationCenter)
    expect(wrapper.get('.notification-badge').text()).toBe('1')
    await wrapper.get('.notification-root').trigger('mouseenter')
    expect(wrapper.get('.notification-panel').text()).toContain('T0001')
    expect(wrapper.find('.notification-badge').exists()).toBe(false)
    setLocale('en'); await flushPromises()
    expect(wrapper.get('.notification-panel').text()).toContain('Medication delivery')
    await wrapper.get('.notification-panel header button').trigger('click')
    expect(wrapper.get('.notification-panel').text()).toContain('No notifications yet')
    wrapper.unmount()
  })
  it('opens by click and closes on Escape', async () => {
    const wrapper = mount(NotificationCenter, { attachTo: document.body })
    await wrapper.get('.notification-bell').trigger('click')
    expect(wrapper.find('.notification-panel').exists()).toBe(true)
    await wrapper.get('.notification-root').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('.notification-panel').exists()).toBe(false)
    wrapper.unmount()
  })
})

it('retains the latest ten notifications and restores them only for their account', () => {
  notificationStore.setUser('notification-test-user')
  try {
    for (let index = 1; index <= 11; index++) notificationStore.add({ text: String(index) })
    notificationStore.markAllRead()
    notificationStore.setUser(null)
    expect(notificationStore.items.value).toHaveLength(0)
    notificationStore.setUser('notification-test-user')
    expect(notificationStore.items.value.map(item => item.text)).toEqual(
      ['11', '10', '9', '8', '7', '6', '5', '4', '3', '2'],
    )
    expect(notificationStore.items.value.every(item => item.read)).toBe(true)
    notificationStore.clear()
    notificationStore.setUser(null)
    notificationStore.setUser('notification-test-user')
    expect(notificationStore.items.value).toHaveLength(0)
  } finally {
    notificationStore.clear()
    notificationStore.setUser(null)
  }
})
