const router = require('express').Router()
const { db } = require('../database/db')
const { auth } = require('../middleware/auth')
const { period } = require('./validate')
const { calculate } = require('../utils/statistics')
router.get('/analytics', (req, res) => {
  const [start, end] = period(req.query.start, req.query.end)
  res.json(
    db
      .prepare('SELECT id,name FROM institutions ORDER BY name')
      .all()
      .filter((i) => !req.query.id || i.id === Number(req.query.id))
      .map((i) => ({ ...i, stats: calculate(db, i.id, start, end) })),
  )
})
function csv(v) {
  let s = String(v ?? '')
  if (/^[=+@\-\t\r]/.test(s)) s = "'" + s
  return '"' + s.replaceAll('"', '""') + '"'
}
router.get('/analytics/csv', auth('expert', 'admin'), (req, res) => {
  const [start, end] = period(req.query.start, req.query.end)
  const rows = db
    .prepare(
      `SELECT i.name,s.title,r.id,r.created_at,c.name criterion,c.weight,a.score FROM responses r JOIN surveys s ON s.id=r.survey_id JOIN institutions i ON i.id=s.institution_id JOIN response_answers a ON a.response_id=r.id JOIN survey_criteria c ON c.id=a.criterion_id WHERE r.is_hidden=0 AND date(r.created_at) BETWEEN ? AND ? AND (?=0 OR i.id=?) ORDER BY r.id,c.id`,
    )
    .all(start, end, Number(req.query.id) || 0, Number(req.query.id) || 0)
  const body = [
    ['Учреждение', 'Анкета', 'Ответ', 'Дата', 'Критерий', 'Вес', 'Оценка'],
    ...rows.map((r) => Object.values(r)),
  ]
    .map((r) => r.map(csv).join(';'))
    .join('\r\n')
  res
    .type('text/csv; charset=utf-8')
    .attachment('medquality.csv')
    .send('\uFEFF' + body)
})
module.exports = router
