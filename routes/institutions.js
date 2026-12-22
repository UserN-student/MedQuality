const router = require('express').Router()
const { db, transaction } = require('../database/db')
const { auth } = require('../middleware/auth')
const { check, field } = require('./validate')
const { calculate } = require('../utils/statistics')
router.get('/institutions', (req, res) =>
  res.json(
    db
      .prepare('SELECT * FROM institutions ORDER BY name')
      .all()
      .map((i) => ({ ...i, stats: calculate(db, i.id) })),
  ),
)
router.post('/institutions', auth('admin'), (req, res) => {
  const { id, name, address, type, description } = req.body
  const args = [
    field(name),
    field(address),
    field(type),
    field(description, 2000),
  ]
  if (id) {
    check(
      db
        .prepare(
          'UPDATE institutions SET name=?,address=?,type=?,description=? WHERE id=?',
        )
        .run(...args, id).changes,
    )
    return res.json({ id })
  }
  res.json({
    id: db
      .prepare(
        'INSERT INTO institutions(name,address,type,description) VALUES(?,?,?,?)',
      )
      .run(...args).lastInsertRowid,
  })
})
router.get('/surveys/:id', (req, res) => {
  const s = db.prepare('SELECT * FROM surveys WHERE id=?').get(req.params.id)
  check(s && s.is_published, 'Анкета недоступна')
  res.json({
    ...s,
    criteria: db
      .prepare('SELECT * FROM survey_criteria WHERE survey_id=?')
      .all(s.id),
  })
})
router.get('/institutions/:id', (req, res) => {
  const i = db
    .prepare('SELECT * FROM institutions WHERE id=?')
    .get(req.params.id)
  check(i, 'Учреждение не найдено')
  res.json({
    ...i,
    stats: calculate(db, i.id),
    surveys: db
      .prepare(
        'SELECT id,title FROM surveys WHERE institution_id=? AND is_published=1 ORDER BY id DESC',
      )
      .all(i.id),
    reviews: db
      .prepare(
        `SELECT r.id,r.comment,r.created_at,u.id user_id,u.full_name,ROUND(SUM(a.score*c.weight)/SUM(c.weight)*20,2) quality
 FROM responses r JOIN users u ON u.id=r.user_id JOIN surveys s ON s.id=r.survey_id JOIN response_answers a ON a.response_id=r.id JOIN survey_criteria c ON c.id=a.criterion_id
 WHERE s.institution_id=? AND r.is_hidden=0 AND r.comment!='' GROUP BY r.id ORDER BY r.created_at DESC`,
      )
      .all(i.id),
  })
})
router.get('/admin/surveys', auth('admin'), (req, res) =>
  res.json(
    db
      .prepare(
        'SELECT s.*,i.name institution,EXISTS(SELECT 1 FROM responses WHERE survey_id=s.id) locked FROM surveys s JOIN institutions i ON i.id=s.institution_id ORDER BY s.id DESC',
      )
      .all()
      .map((s) => ({
        ...s,
        criteria: db
          .prepare('SELECT * FROM survey_criteria WHERE survey_id=?')
          .all(s.id),
      })),
  ),
)
router.post('/admin/surveys', auth('admin'), (req, res) => {
  const { id, institution_id, title, criteria, is_published } = req.body
  check(
    db.prepare('SELECT id FROM institutions WHERE id=?').get(institution_id),
  )
  check(typeof is_published === 'boolean')
  const name = field(title)
  const locked =
    id && db.prepare('SELECT 1 FROM responses WHERE survey_id=?').get(id)
  if (locked) {
    check(
      db
        .prepare('UPDATE surveys SET is_published=? WHERE id=?')
        .run(+is_published, id).changes,
    )
    return res.json({ id })
  }
  check(Array.isArray(criteria) && criteria.length > 0 && criteria.length <= 30)
  const list = criteria.map((c) => ({
    name: field(c.name),
    weight: Number(c.weight),
  }))
  check(
    new Set(list.map((c) => c.name.toLowerCase())).size === list.length &&
      list.every(
        (c) => Number.isFinite(c.weight) && c.weight > 0 && c.weight <= 100,
      ),
    'Критерии должны быть уникальными, вес от 0 до 100',
  )
  res.json({
    id: transaction(() => {
      let key = id
      if (key) {
        check(
          db
            .prepare(
              'UPDATE surveys SET title=?,institution_id=?,is_published=? WHERE id=?',
            )
            .run(name, institution_id, +is_published, key).changes,
        )
        db.prepare('DELETE FROM survey_criteria WHERE survey_id=?').run(key)
      } else
        key = db
          .prepare(
            'INSERT INTO surveys(institution_id,title,is_published) VALUES(?,?,?)',
          )
          .run(institution_id, name, +is_published).lastInsertRowid
      for (const c of list)
        db.prepare(
          'INSERT INTO survey_criteria(survey_id,name,weight) VALUES(?,?,?)',
        ).run(key, c.name, c.weight)
      return key
    }),
  })
})
module.exports = router
