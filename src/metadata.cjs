'use strict';
function metadata(db) {
  db.exec('CREATE TABLE IF NOT EXISTS community_meta(name TEXT PRIMARY KEY,value TEXT NOT NULL)');
  const get = name => db.prepare('SELECT value FROM community_meta WHERE name=?').get(name)?.value;
  function keep(name, make) {
    if (get(name) === undefined)
      db.prepare('INSERT OR IGNORE INTO community_meta VALUES (?,?)').run(name, make());
    return get(name);
  }
  return {get,keep};
}
module.exports={metadata};
