const { db } = require('../database/db')
function current(req) {
  return (
    req.session.user &&
    db
      .prepare('SELECT id,username,full_name,role FROM users WHERE id=?')
      .get(req.session.user)
  )
}
function auth(...roles) {
  return (req, res, next) => {
    const user = current(req)
    if (!user) return res.status(401).json({ error: 'Войдите в систему' })
    if (roles.length && !roles.includes(user.role))
      return res.status(403).json({ error: 'Недостаточно прав' })
    req.user = user
    next()
  }
}
module.exports = { auth, current }
