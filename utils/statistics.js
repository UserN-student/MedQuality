const round = (n) => Math.round(n * 100) / 100
function weighted(rows) {
  const total = rows.reduce((s, r) => s + r.weight, 0)
  return total
    ? round(
        (rows.reduce((s, r) => s + r.average * r.weight, 0) / total / 5) * 100,
      )
    : null
}
function calculate(
  db,
  id,
  start = '0000-01-01',
  end = '9999-12-31',
  previous = true,
) {
  const rows = db
    .prepare(
      `SELECT c.name,c.weight,a.score,r.id response_id,r.comment,substr(r.created_at,1,7) month,s.id survey_id
 FROM responses r JOIN surveys s ON s.id=r.survey_id JOIN response_answers a ON a.response_id=r.id JOIN survey_criteria c ON c.id=a.criterion_id
 WHERE s.institution_id=? AND r.is_hidden=0 AND date(r.created_at) BETWEEN ? AND ?`,
    )
    .all(id, start, end)
  const group = (list, key) => Map.groupBy(list, key)
  const summarize = (list) =>
    [...group(list, (r) => JSON.stringify([r.name, r.weight]))]
      .map(([, v]) => ({
        name: v[0].name,
        weight: v[0].weight,
        average: v.reduce((s, r) => s + r.score, 0) / v.length,
        count: v.length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru') || a.weight - b.weight)
  const criteria = summarize(rows)
  const signatures = [...group(rows, (r) => r.survey_id)].map(([, v]) =>
    JSON.stringify(summarize(v).map(({ name, weight }) => [name, weight])),
  )
  const groups = [...new Set(signatures)]
  const responses = [...group(rows, (r) => r.response_id)].map(([, v]) => ({
    comment: v[0].comment,
    score: weighted(summarize(v)),
  }))
  const distribution = [1, 2, 3, 4, 5].map((score) => ({
    score,
    count: rows.filter((r) => r.score === score).length,
  }))
  const dynamics = [...group(rows, (r) => r.month)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, quality: weighted(summarize(v)) }))
  const result = {
    quality: weighted(criteria),
    criteria,
    count: responses.length,
    reviews: responses.filter((r) => r.comment).length,
    distribution,
    dynamics,
    positive: responses.filter((r) => r.comment && r.score >= 80).length,
    negative: responses.filter((r) => r.comment && r.score < 60).length,
    neutral: responses.filter((r) => r.comment && r.score >= 60 && r.score < 80)
      .length,
    best: criteria.length
      ? criteria.reduce((a, b) => (a.average >= b.average ? a : b))
      : null,
    worst: criteria.length
      ? criteria.reduce((a, b) => (a.average <= b.average ? a : b))
      : null,
    signatures: groups,
    mixed: groups.length > 1,
    change: null,
  }
  if (previous && start !== '0000-01-01' && end !== '9999-12-31') {
    const from = new Date(start + 'T00:00:00Z'),
      to = new Date(end + 'T00:00:00Z')
    const date = (t) => new Date(t).toISOString().slice(0, 10)
    const prior = calculate(
      db,
      id,
      date(+from - (+to - +from + 86400000)),
      date(+from - 86400000),
      false,
    )
    if (
      result.quality !== null &&
      prior.quality !== null &&
      groups.length === 1 &&
      prior.signatures[0] === groups[0] &&
      !prior.mixed
    )
      result.change = round(result.quality - prior.quality)
  }
  result.criteria = result.criteria.map((c) => ({
    ...c,
    average: round(c.average),
  }))
  if (result.best)
    result.best = { ...result.best, average: round(result.best.average) }
  if (result.worst)
    result.worst = { ...result.worst, average: round(result.worst.average) }
  return result
}
module.exports = { weighted, calculate }
