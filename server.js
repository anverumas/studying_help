const express = require('express');
const app = express();
app.use(express.static(__dirname));
app.use(express.json());
const database = require('better-sqlite3');

const db = new database('diary.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY,
    name TEXT,
    review TEXT NOT NULL DEFAULT ''
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS student_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL DEFAULT '',
    class_name TEXT NOT NULL DEFAULT ''
  );
  INSERT OR IGNORE INTO student_profile (id) VALUES (1);
`);

const getProfileStatement = db.prepare(`
  SELECT name, class_name AS class
  FROM student_profile
  WHERE id = 1
`);

const saveProfileStatement = db.prepare(`
  INSERT INTO student_profile (id, name, class_name)
  VALUES (1, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    class_name = excluded.class_name
`);

if (!db.pragma('table_info(subjects)').some(column => column.name === 'review')) {
  db.exec("ALTER TABLE subjects ADD COLUMN review TEXT NOT NULL DEFAULT ''");
}

if (!db.pragma('table_info(subjects)').some(column => column.name === 'submitted_at')) {
  db.exec('ALTER TABLE subjects ADD COLUMN submitted_at TEXT');
}

db.exec(`CREATE TABLE IF NOT EXISTS marks (
  id INTEGER PRIMARY KEY,
  subject_id INTEGER,
  grade INTEGER,
  FOREIGN KEY (subject_id) REFERENCES subjects(id)
  ON DELETE CASCADE
);
`);

db.exec(`
  DELETE FROM marks
  WHERE id NOT IN (
    SELECT MIN(id)
    FROM marks
    GROUP BY subject_id
  );
`);
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS marks_subject_unique
  ON marks(subject_id);
`);
db.pragma('foreign_keys = ON');

console.log(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all());

const statement = db.prepare(`
  INSERT INTO subjects (name, review, submitted_at)
  VALUES (?, ?, datetime('now', 'localtime'));
`);

console.log(db.prepare('SELECT * FROM subjects').all());
app.post('/subjects', (req, res) => {
  const name = req.body.name;
  const review = req.body.review ?? '';
  if (typeof name !== 'string' || !name.trim() || typeof review !== 'string') {
    return res.status(400).json({
      message: 'Invalid subject name or review'
    });
  }
  try {
  const result = statement.run(name, review);
res.status(201).json({
  message: 'Subject created',
  id: result.lastInsertRowid
});
  } catch (error) {
res.status(500).json({
  message: 'Failed to save subject'
});
  }
});

app.get('/subjects', (req, res) => {
  const subjects = db.prepare('SELECT * FROM subjects').all();
  res.json(subjects);
});

app.get('/profile', (req, res) => {
  const profile = getProfileStatement.get();
  res.json(profile);
});

app.put('/profile', (req, res) => {
  const { name, class: className } = req.body;
  if (typeof name !== 'string' || typeof className !== 'string') {
    return res.status(400).json({
      message: 'Name and class must be strings'
    });
  }
  if (!name.trim() || !className.trim()) {
    return res.status(400).json({
      message: 'Name and class are required'
    });
  }

  try {
    saveProfileStatement.run(name.trim(), className.trim());
    res.status(200).json({
      message: 'Profile updated'
    });
  } catch (error) {
    console.error('Failed to save profile:', error);
    res.status(500).json({
      message: 'Failed to save profile'
    });
  }
});

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});

app.get('/marks', (req, res) => {
  const marks = db.prepare('SELECT * FROM marks').all();
  res.json(marks);
});

app.get('/results', (req, res) => {
  const results = db.prepare(`
    SELECT subjects.id, subjects.name, subjects.review, marks.grade, subjects.submitted_at
    FROM subjects
    LEFT JOIN marks ON marks.subject_id = subjects.id
    ORDER BY subjects.id
  `).all();
  res.json(results);
});

const addMarkStatement = db.prepare(`
  INSERT INTO marks (subject_id, grade)
  VALUES (?, ?)
  ON CONFLICT(subject_id) DO UPDATE SET grade = excluded.grade;
`);

const getMarkSubjectStatement = db.prepare(`
  SELECT subject_id
  FROM marks
  WHERE id = ?
`);

const updateSubmittedAtStatement = db.prepare(`
  UPDATE subjects
  SET submitted_at = datetime('now', 'localtime')
  WHERE id = ?
`);

console.log(db.prepare('SELECT * FROM marks').all());

app.post('/marks', (req, res) => {
  const subjectId = req.body.subject_id;
  const grade = req.body.grade;
  
  if (!Number.isInteger(grade) || grade < 1 || grade > 5) {
  return res.status(400).json({
    message: 'Invalid grade'
  });
}
  if (!Number.isInteger(subjectId) || subjectId <= 0) {
    return res.status(400).json({
      message: 'Invalid subject ID'
    });
  }
  try {
  addMarkStatement.run(subjectId, grade);
  updateSubmittedAtStatement.run(subjectId);
  const mark = db.prepare('SELECT id FROM marks WHERE subject_id = ?').get(subjectId);

  res.status(201).json({
    message: 'Mark created',
    id: mark.id
  });
} catch (error) {
  res.status(500).json({
    message: 'Failed to create mark'
  });
}
  
});

const updateMark = db.prepare(`
  UPDATE marks
  SET grade = ?
  WHERE id = ?;
`);

app.put('/marks/:id', (req, res) => {
  const id = req.params.id;
  const grade = req.body.grade;
  if (!Number.isInteger(grade) || grade < 1 || grade > 5) {
    return res.status(400).json({
      message: 'Invalid grade'
    });
  }
  try {
    const result = updateMark.run(grade, id);
    if (result.changes === 0) {
      return res.status(404).json({
        message: 'Mark not found'
      });
    }
    const mark = getMarkSubjectStatement.get(id);
    updateSubmittedAtStatement.run(mark.subject_id);
    res.status(200).json({
      message: 'Mark updated'
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to update mark'
    });
  }
});



const deleteStatement = db.prepare(`
  DELETE FROM subjects
  WHERE id = ?;
`);

app.delete('/subjects/:id', (req, res) => {
  const id = req.params.id;
  try {
  const result = deleteStatement.run(id);
  if (result.changes === 0) {
    return res.status(404).json({
    message: 'Subject not found'
})}
res.status(200).json({
  message: 'Subject deleted'
});
  } catch (error) {
res.status(500).json({
  message: 'Failed to delete subject'
});
  }
});

const updateStatement = db.prepare(`
  UPDATE subjects
  SET name = ?, review = ?, submitted_at = datetime('now', 'localtime')
  WHERE id = ?;
`);

app.put('/subjects/:id', (req, res) => {
  const id = req.params.id;
  const name = req.body.name;
  const review = req.body.review ?? '';
  if (typeof name !== 'string' || !name.trim() || typeof review !== 'string') {
    return res.status(400).json({
      message: 'Invalid subject name or review'
    });
  }
  try {
    const result = updateStatement.run(name, review, id);
    if (result.changes === 0) {
      return res.status(404).json({
        message: 'Subject not found'
      });
    }
    res.status(200).json({
      message: 'Subject updated'
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to update subject'
    });
  }
});

console.log(db.pragma('foreign_key_list(marks)'));