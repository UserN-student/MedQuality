const router = require('express').Router()
const { db } = require('../database/db')
const { auth } = require('../middleware/auth')
const { check, field, period } = require('./validate')
const { calculate } = require('../utils/statistics')
const sql =
  'SELECT a.*,u.full_name author,i.name institution FROM articles a JOIN users u ON a.author_id=u.id JOIN institutions i ON a.institution_id=i.id'
const withStats = (a) => ({
  ...a,
  stats: a.statistics_snapshot ? JSON.parse(a.statistics_snapshot) : null,
})
router.get('/articles', (req, res) =>
  res.json(
    db
      .prepare(
        sql + " WHERE status='published' ORDER BY published_at DESC,id DESC",
      )
      .all()
      .map(withStats),
  ),
)
router.get('/articles/:id', (req, res) => {
  const a = db
    .prepare(sql + " WHERE a.id=? AND status='published'")
    .get(req.params.id)
  check(a, 'Статья недоступна')
  res.json(withStats(a))
})
router.get('/workspace/articles', auth('expert', 'admin'), (req, res) =>
  res.json(
    (req.user.role === 'admin'
      ? db.prepare(sql + ' ORDER BY a.id DESC').all()
      : db
          .prepare(sql + ' WHERE author_id=? ORDER BY a.id DESC')
          .all(req.user.id)
    ).map(withStats),
  ),
)
router.post('/workspace/articles/preview', auth('expert'), (req, res) => {
  const [start, end] = period(req.body.period_start, req.body.period_end, true)
  check(
    db
      .prepare('SELECT id FROM institutions WHERE id=?')
      .get(req.body.institution_id),
  )
  res.json(calculate(db, req.body.institution_id, start, end))
})
router.post('/workspace/articles', auth('expert'), (req, res) => {
  const d = req.body
  const [start, end] = period(d.period_start, d.period_end, true)
  check(
    db.prepare('SELECT id FROM institutions WHERE id=?').get(d.institution_id),
  )
  const keys = [
    'title',
    'summary',
    'content',
    'strengths',
    'weaknesses',
    'conclusion',
  ]
  const args = [
    d.institution_id,
    ...keys.map((k) =>
      field(d[k], k === 'title' ? 200 : k === 'summary' ? 500 : 12000),
    ),
    start,
    end,
  ]
  if (d.id) {
    check(
      db
        .prepare(
          "UPDATE articles SET institution_id=?,title=?,summary=?,content=?,strengths=?,weaknesses=?,conclusion=?,period_start=?,period_end=? WHERE id=? AND author_id=? AND status='draft'",
        )
        .run(...args, d.id, req.user.id).changes,
      'Снимите статью с публикации перед редактированием',
    )
    return res.json({ id: d.id })
  }
  res.json({
    id: db
      .prepare(
        'INSERT INTO articles(institution_id,title,summary,content,strengths,weaknesses,conclusion,period_start,period_end,author_id) VALUES(?,?,?,?,?,?,?,?,?,?)',
      )
      .run(...args, req.user.id).lastInsertRowid,
  })
})
router.patch('/workspace/articles/:id', auth('expert', 'admin'), (req, res) => {
  const a = db.prepare('SELECT * FROM articles WHERE id=?').get(req.params.id)
  check(a && (req.user.role === 'admin' || a.author_id === req.user.id))
  check(['draft', 'published'].includes(req.body.status))
  if (req.body.status === 'published') {
    check(
      req.user.role === 'expert' && a.status === 'draft',
      'Публикация доступна автору черновика',
    )
    db.prepare(
      "UPDATE articles SET status='published',published_at=CURRENT_TIMESTAMP,statistics_snapshot=? WHERE id=?",
    ).run(
      JSON.stringify(
        calculate(db, a.institution_id, a.period_start, a.period_end),
      ),
      a.id,
    )
  } else db.prepare("UPDATE articles SET status='draft' WHERE id=?").run(a.id)
  res.json({})
})
module.exports = router
