const view = $('#view')
async function list() {
  view.replaceChildren()
  button(view, 'Написать статью', () => edit({}), 'primary')
  for (const a of await api('workspace/articles')) {
    const c = el(view, 'section')
    el(c, 'h2', a.title)
    el(c, 'small', a.status === 'published' ? 'Опубликована' : 'Черновик')
    if (a.status === 'draft') {
      button(c, 'Редактировать', () => edit(a))
      button(
        c,
        'Опубликовать',
        async () => {
          await api('workspace/articles/' + a.id, 'PATCH', {
            status: 'published',
          })
          list()
        },
        'primary',
      )
    } else {
      link(c, 'Читать', '/article.html?id=' + a.id)
      button(c, 'Снять с публикации', async () => {
        await api('workspace/articles/' + a.id, 'PATCH', { status: 'draft' })
        list()
      })
    }
  }
}
async function edit(a) {
  view.replaceChildren()
  el(view, 'h2', 'Редактор публикации')
  const f = el(view, 'form')
  const s = formField(f, 'institution_id', 'Учреждение', '', 'select')
  for (const i of await api('institutions')) s.add(new Option(i.name, i.id))
  if (a.institution_id) s.value = a.institution_id
  for (const [k, l, t] of [
    ['title', 'Заголовок', 'text'],
    ['summary', 'Краткое описание', 'textarea'],
    ['period_start', 'Начало периода', 'date'],
    ['period_end', 'Конец периода', 'date'],
    ['content', 'Аналитический текст', 'textarea'],
    ['strengths', 'Положительные стороны', 'textarea'],
    ['weaknesses', 'Проблемные стороны', 'textarea'],
    ['conclusion', 'Заключение и рекомендации', 'textarea'],
  ])
    formField(f, k, l, a[k], t)
  const preview = el(view, 'article', '', 'reading')
  button(f, 'Предварительный просмотр', async () => {
    if (!f.reportValidity()) return
    const d = data(f),
      stats = await api('workspace/articles/preview', 'POST', d)
    preview.replaceChildren()
    articleBody(preview, {
      ...d,
      stats,
      institution: s.selectedOptions[0].text,
      author: (await user).full_name,
    })
    preview.scrollIntoView()
  })
  el(f, 'button', 'Сохранить черновик')
  f.onsubmit = async (e) => {
    e.preventDefault()
    await api('workspace/articles', 'POST', { ...data(f), id: a.id })
    list()
  }
  button(view, 'К списку', list)
}
async function start() {
  if ((await user)?.role !== 'expert') return location.replace('/login.html')
  list()
}
start()
