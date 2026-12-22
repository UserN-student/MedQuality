function check(ok, message = 'Проверьте заполнение полей') {
  if (!ok) throw Object.assign(Error(message), { status: 422 })
}
function field(value, max = 200, required = true) {
  check(
    typeof value === 'string' &&
      value.length <= max &&
      (!required || value.trim()),
  )
  return value.trim()
}
function period(start, end, required = false) {
  if (!required && !start && !end) return ['0000-01-01', '9999-12-31']
  const valid = (v) =>
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v &&
    v >= '1900-01-01'
  check(
    valid(start) && valid(end) && start <= end,
    'Укажите корректные даты периода',
  )
  return [start, end]
}
module.exports = { check, field, period }
