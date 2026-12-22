const router = require('express').Router()
const { db, transaction } = require('../database/db')
const { auth } = require('../middleware/auth')
const { check, field } = require('./validate')
router.post('/responses', auth('visitor'), (req, res) => {
  const { survey_id, answers, comment } = req.body
  const s = db
    .prepare('SELECT * FROM surveys WHERE id=? AND is_published=1')
    .get(survey_id)
  check(s, 'Анкета недоступна')
  check(
    !db
      .prepare('SELECT id FROM responses WHERE survey_id=? AND user_id=?')
      .get(s.id, req.user.id),
    'Вы уже заполняли эту анкету',
  )
  const criteria = db
    .prepare('SELECT id FROM survey_criteria WHERE survey_id=?')
    .all(s.id)
  check(
    answers &&
      typeof answers === 'object' &&
      Object.keys(answers).length === criteria.length &&
      criteria.every(
        (c) =>
          Number.isInteger(answers[c.id]) &&
          answers[c.id] >= 1 &&
          answers[c.id] <= 5,
      ),
    'Оцените все критерии от 1 до 5',
  )
  const id = transaction(() => {
    const id = db
      .prepare('INSERT INTO responses(survey_id,user_id,comment) VALUES(?,?,?)')
      .run(s.id, req.user.id, field(comment, 3000, false)).lastInsertRowid
    for (const c of criteria)
      db.prepare(
        'INSERT INTO response_answers(response_id,survey_id,criterion_id,score) VALUES(?,?,?,?)',
      ).run(id, s.id, c.id, answers[c.id])
    return id
  })
  res.json({ id })
})
const list = `SELECT r.*,i.name institution,s.title,u.full_name,ROUND(SUM(a.score*c.weight)/SUM(c.weight)*20,2) quality FROM responses r JOIN surveys s ON s.id=r.survey_id JOIN institutions i ON i.id=s.institution_id JOIN users u ON u.id=r.user_id JOIN response_answers a ON a.response_id=r.id JOIN survey_criteria c ON c.id=a.criterion_id`
router.get('/profile', auth(), (req, res) =>
  res.json(
    db
      .prepare(
        list + ' WHERE r.user_id=? GROUP BY r.id ORDER BY r.created_at DESC',
      )
      .all(req.user.id),
  ),
)
router.get('/admin/responses', auth('admin'), (req, res) =>
  res.json(
    db.prepare(list + ' GROUP BY r.id ORDER BY r.created_at DESC').all(),
  ),
)
router.patch('/responses/:id', auth('visitor'), (req, res) => {
  check(
    db
      .prepare('UPDATE responses SET comment=? WHERE id=? AND user_id=?')
      .run(field(req.body.comment, 3000, false), req.params.id, req.user.id)
      .changes,
    'Отзыв не найден',
  )
  res.json({})
})
router.delete('/responses/:id/comment', auth('visitor'), (req, res) => {
  check(
    db
      .prepare("UPDATE responses SET comment='' WHERE id=? AND user_id=?")
      .run(req.params.id, req.user.id).changes,
  )
  res.json({})
})
router.patch('/admin/responses/:id', auth('admin'), (req, res) => {
  check(typeof req.body.hidden === 'boolean')
  check(
    db
      .prepare('UPDATE responses SET is_hidden=? WHERE id=?')
      .run(+req.body.hidden, req.params.id).changes,
  )
  res.json({})
})
module.exports = router
