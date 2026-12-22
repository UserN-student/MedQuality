async function start() {
  if ($('#article')) {
    const a = await api('articles/' + id)
    articleBody($('#article'), a)
    link(
      $('#article'),
      'Страница учреждения',
      '/institution.html?id=' + a.institution_id,
    )
    for (const x of (await api('articles')).filter(
      (x) =>
        x.institution_id === a.institution_id &&
        x.id !== a.id &&
        x.published_at <= a.published_at,
    ))
      articleCard($('#related'), x)
    return
  }
  const [articles, places] = await Promise.all([
    api('articles'),
    api('institutions'),
  ])
  const box = el($('#platform'), 'div', '', 'metrics')
  for (const [v, t] of [
    [places.length, 'Учреждений'],
    [places.reduce((s, i) => s + i.stats.count, 0), 'Анкет'],
    [articles.length, 'Публикаций'],
  ]) {
    const e = el(box, 'div')
    el(e, 'strong', String(v))
    el(e, 'small', t)
  }
  function render() {
    const q = $('#search').value.toLowerCase()
    $('#stories').replaceChildren()
    $('#places').replaceChildren()
    const list = articles.filter((a) =>
      (a.title + ' ' + a.institution + ' ' + a.summary)
        .toLowerCase()
        .includes(q),
    )
    if (list.length) {
      articleCard($('#stories'), list[0], 'featured')
      const grid = el($('#stories'), 'div', '', 'storygrid')
      list.slice(1).forEach((a) => articleCard(grid, a))
    } else el($('#stories'), 'p', 'Публикации не найдены')
    for (const i of places.filter((i) =>
      (i.name + ' ' + i.type).toLowerCase().includes(q),
    )) {
      const c = el($('#places'), 'section')
      el(c, 'small', i.type)
      link(el(c, 'h3'), i.name, '/institution.html?id=' + i.id)
      el(c, 'strong', percent(i.stats.quality), 'rating')
    }
  }
  $('#search').oninput = render
  render()
}
start()
