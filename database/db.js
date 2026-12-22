const { DatabaseSync } = require('node:sqlite')
const db = new DatabaseSync(
  process.env.DB_FILE || __dirname + '/quality.sqlite',
)
db.exec(require('fs').readFileSync(__dirname + '/schema.sql', 'utf8'))
function transaction(action) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = action()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
module.exports = { db, transaction }
transaction(() => require('./seed')(db))
