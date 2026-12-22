const view = $('#view')
function title(t) {
  view.replaceChildren()
  el(view, 'h2', t)
}
async function places() {
  title('Медицинские учреждения')
  const list = await api('institutions')
  button(view, 'Добавить учреждение', () => editPlace({}), 'primary')
  for (const i of list) {
    const c = el(view, 'section')
    el(c, 'h3', i.name)
    el(c, 'p', i.address)
    button(c, 'Изменить', () => editPlace(i))
  }
}
function editPlace(i) {
  title(i.id ? 'Редактирование' : 'Новое учреждение')
  const f = el(view, 'form')
  for (const [k, l] of [
    ['name', 'Название'],
    ['address', 'Адрес'],
    ['type', 'Тип'],
    ['description', 'Описание'],
  ])
    formField(f, k, l, i[k], k === 'description' ? 'textarea' : 'text')
  el(f, 'button', 'Сохранить')
  f.onsubmit = async (e) => {
    e.preventDefault()
    await api('institutions', 'POST', { ...data(f), id: i.id })
    places()
  }
  button(view, 'К списку', places)
}
async function people() {
  title('Пользователи')
  for (const u of await api('users')) {
    const c = el(view, 'section', '', 'row')
    el(c, 'b', u.full_name + ' · ' + u.username)
    if (u.role === 'admin') el(c, 'span', 'Администратор')
    else {
      const s = el(c, 'select')
      for (const [k, n] of [
        ['visitor', 'Посетитель'],
        ['expert', 'Эксперт'],
      ])
        s.add(new Option(n, k))
      s.value = u.role
      button(c, 'Сохранить роль', async () => {
        await api('users/' + u.id, 'PATCH', { role: s.value })
        notice('Роль сохранена')
      })
    }
  }
}
async function surveys() {
  title('Анкеты')
  button(view, 'Создать анкету', () => editSurvey({}), 'primary')
  for (const s of await api('admin/surveys')) {
    const c = el(view, 'section')
    el(c, 'h3', s.title)
    el(
      c,
      'p',
      s.institution +
        ' · ' +
        (s.is_published ? 'Опубликована' : 'Черновик') +
        (s.locked ? ' · Есть ответы' : ''),
    )
    button(c, 'Настроить', () => editSurvey(s))
    button(c, 'Новая версия', () =>
      editSurvey({ ...s, id: undefined, locked: false, is_published: false }),
    )
  }
}
async function editSurvey(s) {
  title(s.id ? 'Настройка анкеты' : 'Новая анкета')
  const f = el(view, 'form')
  const select = formField(f, 'institution_id', 'Учреждение', '', 'select')
  for (const i of await api('institutions'))
    select.add(new Option(i.name, i.id))
  if (s.institution_id) select.value = s.institution_id
  select.disabled = !!s.locked
  formField(f, 'title', 'Название', s.title).disabled = !!s.locked
  const list = el(f, 'div')
  function criterion(c) {
    const row = el(list, 'div', '', 'row')
    const n = formField(row, 'criterion', 'Критерий', c.name)
    const w = formField(row, 'weight', 'Вес', c.weight, 'number')
    w.min = '.01'
    w.max = '100'
    w.step = 'any'
    n.disabled = w.disabled = !!s.locked
    if (!s.locked) button(row, 'Удалить', () => row.remove(), 'danger')
  }
  const defaults = [
    'Вежливость персонала',
    'Время ожидания',
    'Комфорт помещений',
    'Чистота помещений',
    'Доступность информации',
    'Удобство записи на приём',
    'Доступность для маломобильных граждан',
  ]
  ;(s.criteria || defaults.map((name) => ({ name, weight: 1 }))).forEach(
    criterion,
  )
  if (!s.locked)
    button(f, 'Добавить критерий', () => criterion({ name: '', weight: 1 }))
  else
    el(
      f,
      'p',
      'После получения ответов можно изменить только публикацию. Создайте новую версию.',
    )
  const status = formField(
    f,
    'published',
    'Опубликована',
    '',
    'checkbox',
    false,
  )
  status.checked = !!s.is_published
  el(f, 'button', 'Сохранить')
  f.onsubmit = async (e) => {
    e.preventDefault()
    const criteria = [...list.children].map((r) => ({
      name: r.querySelector('[name=criterion]').value,
      weight: Number(r.querySelector('[name=weight]').value),
    }))
    await api('admin/surveys', 'POST', {
      id: s.id,
      institution_id: Number(select.value),
      title: f.elements.title.value,
      criteria,
      is_published: status.checked,
    })
    surveys()
  }
  button(view, 'К списку', surveys)
}
async function reviews() {
  title('Модерация отзывов')
  for (const r of await api('admin/responses')) {
    const c = el(view, 'section')
    el(c, 'h3', r.full_name + ' · ' + r.institution)
    el(c, 'p', r.comment || 'Без комментария')
    el(c, 'small', percent(r.quality) + ' · ' + date(r.created_at))
    button(c, r.is_hidden ? 'Восстановить' : 'Скрыть', async () => {
      await api('admin/responses/' + r.id, 'PATCH', { hidden: !r.is_hidden })
      reviews()
    })
  }
}
async function articles() {
  title('Модерация публикаций')
  for (const a of await api('workspace/articles')) {
    const c = el(view, 'section')
    el(c, 'h3', a.title)
    el(
      c,
      'p',
      a.author +
        ' · ' +
        (a.status === 'published' ? 'Опубликована' : 'Черновик'),
    )
    if (a.status === 'published')
      button(c, 'Снять с публикации', async () => {
        await api('workspace/articles/' + a.id, 'PATCH', { status: 'draft' })
        articles()
      })
  }
}
async function start() {
  if ((await user)?.role !== 'admin') return location.replace('/login.html')
  for (const [t, f] of [
    ['Учреждения', places],
    ['Пользователи', people],
    ['Анкеты', surveys],
    ['Отзывы', reviews],
    ['Публикации', articles],
  ])
    button($('#tabs'), t, f)
  places()
}
start()
