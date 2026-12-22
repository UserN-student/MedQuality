const $ = (s) => document.querySelector(s),
  id = new URLSearchParams(location.search).get('id')
function el(parent, tag, text = '', cls = '') {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  parent.append(e)
  return e
}
function link(parent, text, url, cls = '') {
  const a = el(parent, 'a', text, cls)
  a.href = url
  return a
}
function button(parent, text, action, cls = 'secondary') {
  const b = el(parent, 'button', text, cls)
  b.type = 'button'
  b.onclick = action
  return b
}
function notice(text) {
  $('#notice').textContent = text
  $('#notice').hidden = false
}
$('#notice').onclick = () => ($('#notice').hidden = true)
window.onunhandledrejection = (e) => {
  e.preventDefault()
  notice(e.reason.message)
}
async function api(path, method = 'GET', data) {
  const r = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const result = await r.json()
  if (!r.ok) throw Error(result.error || 'Ошибка запроса')
  return result
}
const user = api('me').then((u) => {
  const a = $('#account')
  if (u) {
    link(
      a,
      u.full_name,
      u.role === 'admin'
        ? '/admin.html'
        : u.role === 'expert'
          ? '/expert.html'
          : '/profile.html',
    )
    button(
      a,
      'Выйти',
      async () => {
        await api('logout', 'POST', {})
        location.href = '/'
      },
      'plain',
    )
  } else link(a, 'Войти', '/login.html')
  return u
})
function formField(
  parent,
  name,
  title,
  value = '',
  type = 'text',
  required = true,
) {
  const l = el(parent, 'label', title)
  const e = el(
    l,
    type === 'textarea' ? 'textarea' : type === 'select' ? 'select' : 'input',
  )
  if (type !== 'textarea' && type !== 'select') e.type = type
  e.name = name
  e.value = value ?? ''
  e.required = required
  return e
}
function data(form) {
  return Object.fromEntries(new FormData(form))
}
function date(value) {
  return value
    ? new Date(value.slice(0, 10) + 'T12:00:00').toLocaleDateString('ru-RU')
    : '—'
}
function percent(value) {
  return value === null || value === undefined
    ? 'Нет оценки'
    : value.toLocaleString('ru-RU') + '%'
}
function stat(parent, s) {
  const box = el(parent, 'div', '', 'metrics')
  for (const [v, t] of [
    [percent(s.quality), 'Качество'],
    [s.count, 'Анкет'],
    [s.reviews, 'Отзывов'],
  ]) {
    const e = el(box, 'div')
    el(e, 'strong', String(v))
    el(e, 'small', t)
  }
}
function bars(parent, items, max) {
  for (const [title, value, detail] of items) {
    const row = el(parent, 'div', '', 'barrow')
    el(row, 'span', title)
    const track = el(row, 'div', '', 'track')
    el(track, 'div', '', 'fill').style.width =
      Math.max(0, Math.min(100, (value / max) * 100)) + '%'
    el(row, 'b', String(detail ?? value))
  }
}
function charts(parent, s) {
  stat(parent, s)
  if (!s.count) {
    el(parent, 'p', 'За выбранный период ответов нет.')
    return
  }
  if (s.mixed)
    el(
      parent,
      'p',
      'Внимание: объединены анкеты с различными критериями или весами. Прямое сравнение ограничено.',
      'hint',
    )
  if (s.best)
    el(
      parent,
      'p',
      'Сильная сторона — ' + s.best.name + ' · слабая — ' + s.worst.name,
      'hint',
    )
  el(parent, 'h3', 'Критерии качества')
  bars(
    parent,
    s.criteria.map((c) => [
      c.name,
      c.average,
      c.average + ' / 5 · ' + c.count + ' отв.',
    ]),
    5,
  )
  el(parent, 'h3', 'Динамика по месяцам')
  bars(
    parent,
    s.dynamics.map((m) => [m.month, m.quality, percent(m.quality)]),
    100,
  )
  el(
    parent,
    'p',
    s.change === null
      ? 'Нет сопоставимого предыдущего периода'
      : 'Изменение за сопоставимый период: ' + s.change + ' п. п.',
  )
  el(parent, 'h3', 'Распределение оценок')
  bars(
    parent,
    s.distribution.map((d) => [d.score + ' из 5', d.count]),
    Math.max(1, ...s.distribution.map((d) => d.count)),
  )
  el(
    parent,
    'p',
    'Положительные отзывы: ' +
      s.positive +
      ' · нейтральные: ' +
      s.neutral +
      ' · отрицательные: ' +
      s.negative,
  )
}
function avatar(parent, r) {
  const a = el(parent, 'span', r.full_name[0], 'avatar')
  a.style.background = ['#8c4053', '#466d83', '#596d42', '#9b6b39', '#68568b'][
    r.user_id % 5
  ]
}
function articleCard(parent, a, cls = '') {
  const c = el(parent, 'article', '', 'story ' + cls)
  el(c, 'small', a.institution + ' · ' + date(a.published_at))
  link(el(c, 'h2'), a.title, '/article.html?id=' + a.id)
  el(c, 'p', a.summary)
  el(c, 'small', a.author + ' · ' + percent(a.stats?.quality))
}
function articleBody(parent, a) {
  el(parent, 'small', a.institution + ' · ' + date(a.published_at))
  el(parent, 'h1', a.title)
  el(parent, 'p', a.summary, 'lead')
  el(
    parent,
    'small',
    a.author + ' · период ' + date(a.period_start) + ' — ' + date(a.period_end),
  )
  for (const [label, key] of [
    ['Анализ', 'content'],
    ['Положительные стороны', 'strengths'],
    ['Проблемные стороны', 'weaknesses'],
    ['Заключение и рекомендации', 'conclusion'],
  ]) {
    el(parent, 'h2', label)
    el(parent, 'p', a[key], 'prose')
  }
  if (a.stats) {
    const panel = el(parent, 'section')
    el(panel, 'h2', 'Статистика публикации')
    charts(panel, a.stats)
  }
}
