import { defineConfig } from 'vitepress'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')

// 站点基础路径（项目页部署必须带仓库名前缀）。
// head 里引用的静态资源不会自动补 base，所以需要这个常量手动拼接。
const BASE = '/mind-book/'

// 书目配置：普通书使用单层目录；多卷本使用 volumes，目录按卷拆分。
// 章节文件名建议：01.md / 02.md ...（数字命名，避免中文路径坑）
const BOOKS = [
  { key: 'daodejing', name: '道德经' },
  { key: 'chuanxilu', name: '传习录（阳明心学）' },
  {
    key: 'maoxuan',
    name: '毛泽东选集',
    volumes: [
      { key: '1', name: '第一卷' },
      { key: '2', name: '第二卷' },
      { key: '3', name: '第三卷' },
      { key: '4', name: '第四卷' },
      { key: '5', name: '第五卷（1977年版）' }
    ]
  },
  {
    key: 'maozedong-wenji',
    name: '毛泽东文集（精选）',
    volumes: [
      { key: '1', name: '第一卷' },
      { key: '2', name: '第二卷' },
      { key: '3', name: '第三卷' },
      { key: '4', name: '第四卷' },
      { key: '5', name: '第五卷' },
      { key: '6', name: '第六卷' },
      { key: '7', name: '第七卷' },
      { key: '8', name: '第八卷' }
    ]
  }
  // { key: 'yijing', name: '易经' }
]

// 从章节正文首行标题里解析出「章节名 + 金句」
// 标题格式：# 书名 · 第N章（篇） · 金句
function parseChapterTitle(firstLine) {
  const raw = firstLine.trim().replace(/^#\s*/, '')
  const parts = raw.split('·').map(s => s.trim()).filter(Boolean)
  if (parts.length >= 3) {
    return { label: parts[1], quote: parts.slice(2).join('·').trim() }
  }
  if (parts.length === 2) {
    return { label: parts[1], quote: '' }
  }
  return { label: '', quote: '' }
}

function buildChapterItems(dir, linkPrefix) {
  if (!fs.existsSync(dir)) return []

  return fs
    .readdirSync(dir)
    // 只认 01.md / 02.md 这类纯数字命名，避免 index.md 之类的页面混进目录
    .filter(f => /^\d+\.md$/.test(f))
    .sort()
    .map(f => {
      const slug = f.replace(/\.md$/, '')
      let label = `第${Number(slug)}章`
      let quote = ''
      try {
        const first = fs.readFileSync(path.join(dir, f), 'utf-8').split('\n')[0]
        const p = parseChapterTitle(first)
        if (p.label) label = p.label
        quote = p.quote
      } catch {
        /* 读不到就用默认章节名 */
      }
      return {
        text: quote ? `${label}:${quote}` : label,
        link: `${linkPrefix}/${slug}`
      }
    })
}

// 生成侧边栏。多卷本比普通书多一层「卷」分组，后续加卷不用改生成逻辑。
function buildBookGroup(book) {
  if (book.volumes) {
    const volumes = book.volumes
      .map(volume => {
        const items = buildChapterItems(
          path.join(root, book.key, volume.key),
          `/${book.key}/${volume.key}`
        )
        return items.length
          ? { text: volume.name, collapsed: true, items }
          : null
      })
      .filter(Boolean)

    return volumes.length
      ? { text: book.name, collapsed: false, items: volumes }
      : null
  }

  const items = buildChapterItems(path.join(root, book.key), `/${book.key}`)
  return items.length
    ? { text: book.name, collapsed: false, items }
    : null
}

// 侧边栏用「对象形式」按路径分段：
// 只有在 /daodejing/ 下的页面才显示道德经目录，
// /books、/about 这类独立页面不匹配任何键，就不显示侧边栏。
// （若写成数组形式，会对所有页面生效——独立页面也会带出目录）
const sidebar = {}
for (const b of BOOKS) {
  const group = buildBookGroup(b)
  if (group) {
    sidebar[`/${b.key}/`] = [group]
  }
}

export default defineConfig({
  title: 'XiXi 慢读',
  description: '经典著作读书笔记：用大白话重读中国经典与近现代重要文集',
  lang: 'zh-CN',

  // 项目页部署：仓库名 mind-book → 必须带前缀 /mind-book/
  // （若以后改成同名库 gaoxi-hub.github.io 再改回 '/'）
  base: BASE,

  // 本地预览地址(http://localhost:5173)不是真链接，跳过死链检查
  ignoreDeadLinks: [/localhost/],

  // 站点图标：朱印「讀」（路径需手动拼 BASE）
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${BASE}favicon.svg` }],
    ['meta', { name: 'theme-color', content: '#f6f1e6' }]
  ],

  themeConfig: {
    nav: [
      { text: '书架', link: '/books' },
      { text: '道德经', link: '/daodejing/01' },
      { text: '传习录', link: '/chuanxilu/01' },
      { text: '关于', link: '/about' }
    ],
    sidebar,
    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: {
                buttonText: '搜索',
                buttonAriaLabel: '搜索全站文章'
              },
              modal: {
                displayDetails: '显示详细列表',
                resetButtonTitle: '清空搜索',
                backButtonTitle: '关闭搜索',
                noResultsText: '没有找到相关内容',
                footer: {
                  selectText: '打开',
                  selectKeyAriaLabel: '回车',
                  navigateText: '切换',
                  navigateUpKeyAriaLabel: '上箭头',
                  navigateDownKeyAriaLabel: '下箭头',
                  closeText: '关闭',
                  closeKeyAriaLabel: 'Esc'
                }
              }
            }
          }
        }
      }
    },
    lastUpdated: true,
    lastUpdatedText: '最后修订于',
    docFooter: { prev: '上一篇', next: '下一篇' },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '主题',
    outlineTitle: '本页目录',

    footer: {
      message: '慢慢读经典，慢慢过日子',
      copyright: 'Copyright © 2026 XiXi · 本站内容为个人读书笔记'
    }
  }
})
