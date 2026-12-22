async function start() {
  if (!(await user)) return location.replace('/login.html')
  const list = await api('profile')
  if (!list.length) el($('#history'), 'p', 'Вы ещё не заполняли анкеты.')
  for (const r of list) {
    const c = el($('#history'), 'section')
    el(c, 'h2', r.institution)
    el(
      c,
      'small',
      r.title +
        ' · ' +
        date(r.created_at) +
        ' · ' +
        percent(r.quality) +
        (r.is_hidden ? ' · Скрыто модератором' : ''),
    )
    const f = el(c, 'form')
    formField(f, 'comment', 'Отзыв', r.comment, 'textarea', false)
    el(f, 'button', 'Сохранить отзыв')
    f.onsubmit = async (e) => {
      e.preventDefault()
      await api('responses/' + r.id, 'PATCH', data(f))
      notice('Отзыв сохранён')
    }
    button(
      c,
      'Удалить текст отзыва',
      async () => {
        if (confirm('Удалить отзыв? Оценки анкеты сохранятся.')) {
          await api('responses/' + r.id + '/comment', 'DELETE', {})
          location.reload()
        }
      },
      'danger',
    )
  }
}
start()
