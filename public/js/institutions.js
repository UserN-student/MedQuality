async function start() {
  if ($('#places')) {
    const list = await api('institutions')
    function render() {
      $('#places').replaceChildren()
      for (const i of list.filter((i) =>
        (i.name + ' ' + i.type + ' ' + i.address)
          .toLowerCase()
          .includes($('#search').value.toLowerCase()),
      )) {
        const c = el($('#places'), 'section')
        el(c, 'small', i.type)
        link(el(c, 'h2'), i.name, '/institution.html?id=' + i.id)
        el(c, 'p', i.address)
        stat(c, i.stats)
      }
    }
    $('#search').oninput = render
    render()
    return
  }
  const i = await api('institutions/' + id),
    u = await user,
    p = $('#place')
  el(p, 'small', i.type)
  el(p, 'h1', i.name)
  el(p, 'p', i.address)
  el(p, 'p', i.description, 'lead')
  const panel = el(p, 'section')
  charts(panel, i.stats)
  const survey = el(p, 'section')
  el(survey, 'h2', 'Оценить обслуживание')
  if (!u) link(survey, 'Войдите, чтобы заполнить анкету', '/login.html')
  else if (u.role === 'visitor')
    for (const s of i.surveys)
      button(survey, s.title, () => fillSurvey(s.id, survey), 'primary')
  if (!i.surveys.length) el(survey, 'p', 'Нет открытых анкет')
  const reviews = el(p, 'section')
  el(reviews, 'h2', 'Отзывы посетителей')
  for (const r of i.reviews) {
    const row = el(reviews, 'article', '', 'review')
    avatar(row, r)
    const body = el(row, 'div')
    el(body, 'b', r.full_name)
    el(body, 'small', date(r.created_at) + ' · ' + percent(r.quality))
    el(body, 'p', r.comment)
  }
  const related = el(p, 'section')
  el(related, 'h2', 'Публикации об учреждении')
  for (const a of (await api('articles')).filter(
    (a) => a.institution_id === i.id,
  ))
    articleCard(related, a)
}
async function fillSurvey(id, p) {
  const s = await api('surveys/' + id)
  p.querySelector('form')?.remove()
  const form = el(p, 'form')
  el(form, 'h3', s.title)
  for (const c of s.criteria) {
    const row = el(form, 'fieldset')
    el(row, 'legend', c.name)
    for (let n = 1; n <= 5; n++) {
      const l = el(row, 'label', String(n), 'choice')
      const input = el(l, 'input')
      Object.assign(input, {
        type: 'radio',
        name: String(c.id),
        value: n,
        required: true,
      })
    }
  }
  formField(
    form,
    'comment',
    'Комментарий (необязательно)',
    '',
    'textarea',
    false,
  )
  el(form, 'button', 'Отправить анкету')
  form.onsubmit = async (e) => {
    e.preventDefault()
    const { comment, ...a } = data(form)
    await api('responses', 'POST', {
      survey_id: id,
      comment,
      answers: Object.fromEntries(
        Object.entries(a).map(([k, v]) => [k, Number(v)]),
      ),
    })
    location.reload()
  }
}
start()
