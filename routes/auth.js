const router = require('express').Router()
const bcrypt = require('bcryptjs')
const { db } = require('../database/db')
const { current, auth } = require('../middleware/auth')
const { check, field } = require('./validate')
router.get('/me', (req, res) => res.json(current(req) || null))
router.post('/register', async (req, res) => {
  const username = field(req.body.username, 40),
    name = field(req.body.full_name, 100),
    password = field(req.body.password, 72)
  check(
    /^[a-zA-Z0-9_-]{3,40}$/.test(username) && password.length >= 8,
    'Логин от 3 символов (латиница), пароль от 8 символов',
  )
  check(
    !db.prepare('SELECT id FROM users WHERE username=?').get(username),
    'Логин занят',
  )
  const hash = await bcrypt.hash(password, 10)
  db.prepare(
    "INSERT INTO users(username,full_name,password_hash,role) VALUES(?,?,?,'visitor')",
  ).run(username, name, hash)
  res.json({})
})
router.post('/login', async (req, res, next) => {
  const user =
    typeof req.body.username === 'string' &&
    db.prepare('SELECT * FROM users WHERE username=?').get(req.body.username)
  if (
    !user ||
    typeof req.body.password !== 'string' ||
    !(await bcrypt.compare(req.body.password, user.password_hash))
  )
    return res.status(401).json({ error: 'Неверный логин или пароль' })
  req.session.regenerate((err) => {
    if (err) return next(err)
    req.session.user = user.id
    res.json({ role: user.role })
  })
})
router.post('/logout', (req, res, next) =>
  req.session.destroy((err) => (err ? next(err) : res.json({}))),
)
router.get('/users', auth('admin'), (req, res) =>
  res.json(
    db
      .prepare(
        'SELECT id,username,full_name,role FROM users ORDER BY full_name',
      )
      .all(),
  ),
)
router.patch('/users/:id', auth('admin'), (req, res) => {
  check(['visitor', 'expert'].includes(req.body.role), 'Недопустимая роль')
  check(
    db
      .prepare("UPDATE users SET role=? WHERE id=? AND role!='admin'")
      .run(req.body.role, req.params.id).changes,
    'Нельзя изменить администратора',
  )
  res.json({})
})
module.exports = router
