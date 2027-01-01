// 사람마다 하나인 Durable Object의 SQLite를 node:sqlite와 같은 모양으로 써요. 로컬 서버는 Node의 SQLite를 그대로 써요.
const LOCAL_ONLY = /PRAGMA (foreign_keys|journal_mode|busy_timeout)=\w+;?/g; // 외래키 확인은 처음부터 켜져 있어요.

function bindable(value) {
  if (value === null || typeof value === 'string' || typeof value === 'number') return value;
  throw new TypeError('Unsupported SQLite value');
}

export class DatabaseSync {
  constructor(storage) {
    this.storage = storage;
    this.sql = storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS hosted_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  }
  meta(key) {
    return this.sql.exec('SELECT value FROM hosted_meta WHERE key=?', key).toArray()[0]?.value;
  }
  setMeta(key, value) {
    if (this.meta(key) !== value)
      this.sql.exec('INSERT OR REPLACE INTO hosted_meta(key,value) VALUES(?,?)', key, value);
  }
  exec(text) {
    const sql = text.replace(LOCAL_ONLY, '').trim();
    const version = /^PRAGMA user_version=(\d+)$/.exec(sql)?.[1]; // 이 저장소는 user_version을 지원하지 않아요.
    if (version) this.setMeta('user_version', version);
    else if (sql) this.sql.exec(sql);
  }
  prepare(sql) {
    if (sql === 'PRAGMA user_version')
      return { get: () => ({ user_version: Number(this.meta('user_version') ?? 0) }) };
    const all = (...values) => this.sql.exec(sql, ...values.map(bindable)).toArray();
    return {
      all,
      get: (...values) => all(...values)[0],
      run: (...values) => {
        all(...values);
        return this.sql.exec('SELECT changes() AS changes, last_insert_rowid() AS lastInsertRowid').one();
      },
    };
  }
  transactionSync(fn) {
    return this.storage.transactionSync(fn);
  }
  close() {}
}
