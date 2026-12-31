<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vitepress'

type ReadingState = {
  read: boolean
  starred: boolean
}

type ReadingStateMap = Record<string, ReadingState>

const STORAGE_KEY = 'mindbook-reading-state:v1'
const route = useRoute()
const state = ref<ReadingState>({ read: false, starred: false })
const feedback = ref('')
let feedbackTimer: number | undefined
let sidebarTimer: number | undefined

function canonicalArticlePath(path: string): string {
  const clean = path.split(/[?#]/, 1)[0].replace(/\.html$/, '').replace(/\/$/, '')
  const match = clean.match(
    /\/((?:daodejing|chuanxilu)\/\d+|(?:maoxuan|maozedong-wenji)\/\d+\/\d+)$/
  )
  return match ? `/${match[1]}` : ''
}

const pageKey = computed(() => canonicalArticlePath(route.path))
const isArticle = computed(() => pageKey.value !== '')

function loadAll(): ReadingStateMap {
  if (typeof window === 'undefined') return {}
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

function findState(all: ReadingStateMap, key: string): ReadingState | undefined {
  if (all[key]) return all[key]
  const alias = Object.keys(all).find((savedKey) => canonicalArticlePath(savedKey) === key)
  return alias ? all[alias] : undefined
}

function renderSidebarMarks() {
  if (typeof window === 'undefined') return
  const all = loadAll()

  document.querySelectorAll<HTMLAnchorElement>('.VPSidebar a.link[href]').forEach((link) => {
    const key = canonicalArticlePath(new URL(link.href, window.location.origin).pathname)
    if (!key) return

    const saved = findState(all, key)
    const read = saved?.read === true
    const starred = saved?.starred === true
    const text = link.querySelector<HTMLElement>('.text')
    if (!text) return

    text.dataset.readingStatus = read ? '✓' : '○'
    text.dataset.readingRead = read ? 'true' : 'false'
    text.dataset.readingStar = starred ? '★' : ''

    const label = text.textContent?.trim() || ''
    text.setAttribute(
      'aria-label',
      `${read ? '已读' : '未读'}，${label}${starred ? '，已星标' : ''}`
    )
  })
}

function scheduleSidebarMarks() {
  window.clearTimeout(sidebarTimer)
  sidebarTimer = window.setTimeout(renderSidebarMarks, 40)
}

function syncState() {
  if (!pageKey.value) {
    state.value = { read: false, starred: false }
    return
  }
  const saved = findState(loadAll(), pageKey.value)
  state.value = {
    read: saved?.read === true,
    starred: saved?.starred === true
  }
}

function saveState(): boolean {
  const all = loadAll()
  const current = { ...state.value }

  // 清理旧 base 路径下可能留下的同页记录，只保留规范化路径。
  for (const savedKey of Object.keys(all)) {
    if (canonicalArticlePath(savedKey) === pageKey.value) delete all[savedKey]
  }

  if (current.read || current.starred) all[pageKey.value] = current

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
    scheduleSidebarMarks()
    return true
  } catch {
    showFeedback('浏览器未能保存记录')
    return false
  }
}

function showFeedback(message: string) {
  feedback.value = message
  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => {
    feedback.value = ''
  }, 1600)
}

function toggleRead() {
  state.value.read = !state.value.read
  if (saveState()) {
    showFeedback(state.value.read ? '已标记为已读' : '已标记为未读')
  }
}

function toggleStarred() {
  state.value.starred = !state.value.starred
  if (saveState()) {
    showFeedback(state.value.starred ? '已加入星标' : '已取消星标')
  }
}

function onStorage(event: StorageEvent) {
  if (event.key === STORAGE_KEY) {
    syncState()
    scheduleSidebarMarks()
  }
}

onMounted(() => {
  syncState()
  scheduleSidebarMarks()
  window.addEventListener('storage', onStorage)
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.clearTimeout(sidebarTimer)
  window.removeEventListener('storage', onStorage)
})

watch(
  () => route.path,
  () => nextTick(() => {
    syncState()
    scheduleSidebarMarks()
  }),
  { flush: 'post' }
)
</script>

<template>
  <div v-if="isArticle" class="reading-actions" aria-label="阅读状态">
    <div class="reading-actions__buttons">
      <button
        type="button"
        class="reading-action reading-action--read"
        :class="{ 'is-active': state.read }"
        :aria-pressed="state.read"
        :title="state.read ? '点击标记为未读' : '点击标记为已读'"
        @click="toggleRead"
      >
        <span class="reading-action__icon" aria-hidden="true">{{ state.read ? '✓' : '○' }}</span>
        <span>{{ state.read ? '已读' : '未读' }}</span>
      </button>

      <button
        type="button"
        class="reading-action reading-action--star"
        :class="{ 'is-active': state.starred }"
        :aria-pressed="state.starred"
        :title="state.starred ? '点击取消星标' : '点击加入星标'"
        @click="toggleStarred"
      >
        <span class="reading-action__icon" aria-hidden="true">{{ state.starred ? '★' : '☆' }}</span>
        <span>{{ state.starred ? '已星标' : '星标' }}</span>
      </button>
    </div>

    <span class="reading-actions__storage">记录保存在本浏览器</span>
    <span class="reading-actions__feedback" role="status" aria-live="polite">{{ feedback }}</span>
  </div>
</template>
