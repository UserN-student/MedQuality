const express = require('express')
const app = express()
app.use(express.json({ limit: '256kb' }))
app.use(
  require('express-session')({
    name: 'medquality.sid',
    secret:
      process.env.SESSION_SECRET ||
      require('crypto').randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'strict', maxAge: 28800000 },
  }),
)
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method !== 'GET' && !req.is('application/json'))
    return res.status(400).json({ error: 'Ожидается JSON' })
  next()
})
app.use('/api', require('./routes/auth'))
app.use(
  '/api',
  require('./routes/institutions'),
  require('./routes/responses'),
  require('./routes/analytics'),
)
app.use('/api', require('./routes/articles'))
app.use(express.static(__dirname + '/public'))
app.use((err, req, res, next) => {
  if (!err.status) console.error(err.message)
  res
    .status(err.status || 500)
    .json({ error: err.status ? err.message : 'Ошибка сервера' })
})
app.listen(process.env.PORT || 3002, 'localhost', () =>
  console.log('MedQuality запущен'),
)
