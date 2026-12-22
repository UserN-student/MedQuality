const bcrypt = require('bcryptjs')
const { calculate } = require('../utils/statistics')
module.exports = function seed(db) {
  if (db.prepare('PRAGMA user_version').get().user_version >= 1) return
  const people = [
    ['admin', 'Администратор', 'Admin123', 'admin'],
    ['expert', 'Елена Воронова', 'Expert123', 'expert'],
    ['bykov', 'Андрей Быков', 'Bykov123', 'visitor'],
    ['morozova', 'Анна Морозова', 'Quality123', 'visitor'],
    ['volkov', 'Сергей Волков', 'Quality123', 'visitor'],
    ['sokolova', 'Мария Соколова', 'Quality123', 'visitor'],
    ['orlov', 'Дмитрий Орлов', 'Quality123', 'visitor'],
  ]
  const addUser = db.prepare(
    'INSERT INTO users(username,full_name,password_hash,role) VALUES(?,?,?,?)',
  )
  const u = people.map(
    (p) =>
      addUser.run(p[0], p[1], bcrypt.hashSync(p[2], 10), p[3]).lastInsertRowid,
  )
  const criteria = [
    'Вежливость персонала',
    'Время ожидания',
    'Комфорт помещений',
    'Чистота помещений',
    'Доступность информации',
    'Удобство записи на приём',
    'Доступность для маломобильных граждан',
  ]
  const places = [
    [
      'Поликлиника «Липовая аллея»',
      'Поликлиника',
      'Амбулаторные консультации и профилактические осмотры',
    ],
    [
      'Больница «Северный берег»',
      'Больница',
      'Стационарные и консультативные услуги',
    ],
    [
      'Медцентр «Ясный сад»',
      'Медицинский центр',
      'Приём специалистов и диагностика',
    ],
    [
      'Детская поликлиника «Маяк»',
      'Детская поликлиника',
      'Плановое обслуживание детей',
    ],
    [
      'Диагностический центр «Горизонт»',
      'Диагностический центр',
      'Лабораторные и инструментальные обследования',
    ],
  ]
  const comments = [
    'Регистрация прошла спокойно. Время ожидания могло быть меньше.',
    'Понравилась чистота и вежливое отношение сотрудников.',
    'Информация о порядке приёма понятна, но хотелось бы более удобной записи.',
    'Зал ожидания удобный. Очередь двигалась постепенно.',
    'В целом порядок есть. Но очередь, похоже, тоже проходит производственную практику.',
  ]
  places.forEach(([name, type, description], p) => {
    const id = db
      .prepare(
        'INSERT INTO institutions(name,address,type,description) VALUES(?,?,?,?)',
      )
      .run(
        name,
        'Вымышленный город, Учебный проезд, ' + (p + 1),
        type,
        description,
      ).lastInsertRowid
    for (let m = 0; m < 6; m++) {
      const date = new Date(
        Date.UTC(
          new Date().getUTCFullYear(),
          new Date().getUTCMonth() - 6 + m,
          8,
        ),
      )
      const month = date.toISOString().slice(0, 7)
      const survey = db
        .prepare(
          'INSERT INTO surveys(institution_id,title,is_published,created_at) VALUES(?,?,?,?)',
        )
        .run(id, 'Обслуживание · ' + month, 0, month + '-01').lastInsertRowid
      const ids = criteria.map(
        (n) =>
          db
            .prepare(
              'INSERT INTO survey_criteria(survey_id,name,weight) VALUES(?,?,1)',
            )
            .run(survey, n).lastInsertRowid,
      )
      for (let v = 0; v < 5; v++) {
        const comment = comments[(v + p + m) % comments.length]
        const response = db
          .prepare(
            'INSERT INTO responses(survey_id,user_id,comment,created_at) VALUES(?,?,?,?)',
          )
          .run(
            survey,
            u[v + 2],
            comment,
            month + '-' + String(8 + v * 3).padStart(2, '0') + ' 10:00:00',
          ).lastInsertRowid
        ids.forEach((c, j) => {
          const base = [3, 3, 4, 4, 3][p] + Math.floor(m / 3)
          const score = Math.max(
            1,
            Math.min(
              5,
              base +
                ((v + j * 2 + m + p) % 3) -
                1 -
                (j === 1 ? 1 : 0) +
                (j === 3 ? 1 : 0),
            ),
          )
          db.prepare(
            'INSERT INTO response_answers(response_id,survey_id,criterion_id,score) VALUES(?,?,?,?)',
          ).run(response, survey, c, score)
        })
      }
    }
    const open = db
      .prepare(
        'INSERT INTO surveys(institution_id,title,is_published) VALUES(?,?,1)',
      )
      .run(id, 'Текущий опрос качества').lastInsertRowid
    for (const name of criteria)
      db.prepare(
        'INSERT INTO survey_criteria(survey_id,name,weight) VALUES(?,?,1)',
      ).run(open, name)
    for (const offset of [2, 0]) {
      const endDate = new Date(
        Date.UTC(
          new Date().getUTCFullYear(),
          new Date().getUTCMonth() - offset,
          0,
        ),
      )
      const startDate = new Date(
        Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth() - 2, 1),
      )
      const start = startDate.toISOString().slice(0, 10),
        end = endDate.toISOString().slice(0, 10)
      const s = calculate(db, id, start, end)
      const title = offset
        ? 'Качество обслуживания: результаты опроса — ' + name
        : name + ': что показала оценка посетителей'
      db.prepare(
        `INSERT INTO articles(institution_id,author_id,title,summary,content,strengths,weaknesses,conclusion,period_start,period_end,statistics_snapshot,status,published_at)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,'published',?)`,
      ).run(
        id,
        u[1],
        title,
        'Учебный анализ ' +
          s.count +
          ' анкет. Итоговая оценка — ' +
          s.quality +
          '%.',
        'За выбранный период исследованы ' +
          s.count +
          ' ответов посетителей. Показатель качества составил ' +
          s.quality +
          '%. Числа описывают учебную выборку и служат основой для обсуждения обслуживания.',
        'Наиболее высокая оценка — ' +
          s.best.name +
          ' (' +
          s.best.average +
          ' из 5).',
        'Наиболее низкая оценка — ' +
          s.worst.name +
          ' (' +
          s.worst.average +
          ' из 5).',
        'Рекомендуется изучить причины низкой оценки по критерию «' +
          s.worst.name +
          '», затем повторить опрос с теми же критериями и весами.',
        start,
        end,
        JSON.stringify(s),
        end,
      )
    }
  })
  db.exec('PRAGMA user_version=1')
}
