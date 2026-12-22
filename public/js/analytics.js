async function start() {
  const places = await api('institutions'),
    u = await user,
    f = $('#filters')
  for (const i of places) f.elements.id.add(new Option(i.name, i.id))
  const compare = el($('#analytics'), 'section')
  el(compare, 'h2', 'Сравнение учреждений')
  const details = el($('#analytics'), 'div')
  async function render() {
    const query = new URLSearchParams(data(f))
    const list = await api('analytics?' + query)
    compare.replaceChildren()
    el(compare, 'h2', 'Сравнение учреждений')
    const compatible = list.filter((i) => i.stats.count)
    const same = compatible.every(
      (i) =>
        !i.stats.mixed &&
        i.stats.signatures[0] === compatible[0]?.stats.signatures[0],
    )
    if (same)
      bars(
        compare,
        compatible.map((i) => [
          i.name,
          i.stats.quality,
          percent(i.stats.quality),
        ]),
        100,
      )
    else
      el(
        compare,
        'p',
        'Критерии или веса различаются, прямое сравнение невозможно.',
      )
    const common = compatible.length
      ? compatible[0].stats.criteria.filter((c) =>
          compatible.every((i) =>
            i.stats.criteria.some(
              (x) => x.name === c.name && x.weight === c.weight,
            ),
          ),
        )
      : []
    for (const c of common) {
      el(compare, 'h3', c.name)
      bars(
        compare,
        compatible.map((i) => [
          i.name,
          i.stats.criteria.find(
            (x) => x.name === c.name && x.weight === c.weight,
          ).average,
        ]),
        5,
      )
    }
    if (u && u.role !== 'visitor')
      link(compare, 'Скачать CSV', '/api/analytics/csv?' + query, 'button')
    details.replaceChildren()
    for (const i of list) {
      const panel = el(details, 'section')
      el(panel, 'h2', i.name)
      charts(panel, i.stats)
    }
  }
  f.onsubmit = (e) => {
    e.preventDefault()
    render()
  }
  render()
}
start()
