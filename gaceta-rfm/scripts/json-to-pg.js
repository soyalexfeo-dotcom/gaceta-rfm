'use strict';
// Importa data/db.json a PostgreSQL (requiere: npm i pg; DATABASE_URL). Idempotente (ON CONFLICT DO NOTHING).
const { Client } = require('pg'), store = require('../store');
(async () => {
  const db = store.load(() => { throw new Error('No existe data/db.json'); }), c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect(); await c.query('BEGIN');
  const q = (t, v) => c.query(t, v);
  await q('INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2', ['mode', db.mode || 'normal']);
  for (const u of db.users) await q('INSERT INTO users(id,email,alias,pass_hash,status,guardian_declared,terms_version,terms_accepted_at,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING', [u.id, u.email, u.alias, u.hash, u.status || 'active', !!u.guardianDeclared, u.termsVersion || null, u.acceptedTermsAt, u.at]);
  for (const a of db.news) {
    await q('INSERT INTO news(id,sub,title,summary,body,image,caption,author,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING', [a.id, a.sub, a.title, a.summary, a.body, a.image, a.caption, a.author, a.at]);
    for (const r of Object.keys(a.reactions)) for (const uid of a.reactions[r]) await q('INSERT INTO news_reactions VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [a.id, uid, r]);
  }
  for (const t of db.threads) {
    await q('INSERT INTO threads(id,sub,title,body,status,author_id,author_alias,author_email,approved,poll,resolution,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING', [t.id, t.sub, t.title, t.body, t.status, t.uid, t.alias, t.email, t.approved, t.poll, t.resolution || null, t.at]);
    for (const v of t.voters) await q('INSERT INTO votes VALUES($1,$2) ON CONFLICT DO NOTHING', [t.id, v]);
    for (const r of t.replies) {
      await q('INSERT INTO replies(id,thread_id,parent_id,quote,body,author_id,author_alias,author_email,approved,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING', [r.id, t.id, r.parentId, r.quote, r.body, r.uid, r.alias, r.email, r.approved, r.at]);
      for (const v of r.voters) await q('INSERT INTO votes VALUES($1,$2) ON CONFLICT DO NOTHING', [r.id, v]);
    }
  }
  for (const r of db.reports || []) await q('INSERT INTO reports(id,thread_id,reply_id,reason,detail,snapshot,reporter_id,status,note,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING', [r.id, r.threadId, r.replyId, r.reason, r.detail, r.snapshot, r.reporterId, r.status, r.note, r.at, r.updatedAt || null]);
  await q('COMMIT'); await c.end(); console.log('Importación completada.');
})().catch(e => { console.error(e); process.exit(1); });
