import initSqlJs from 'sql.js/dist/sql-asm.js';

// A hosting-only SQLite runtime. The local server keeps Node's native SQLite.
let SQL, ready;
export async function initializeSqlite() {
  ready ??= initSqlJs().then((module) => {
    SQL = module;
    return module;
  });
  return ready;
}

function bindValues(values) {
  return values.map((value) => {
    if (typeof value === 'bigint') {
      const number = Number(value);
      if (!Number.isSafeInteger(number)) throw new RangeError('Unsafe SQLite integer');
      return number;
    }
    if (value === null || typeof value === 'string' || typeof value === 'number') return value;
    if (value instanceof Uint8Array) return value;
    throw new TypeError('Unsupported SQLite value');
  });
}

export class DatabaseSync {
  constructor(source = ':memory:') {
    if (!SQL) throw new Error('Initialize hosted SQLite before opening a snapshot');
    if (source !== ':memory:' && !(source instanceof Uint8Array))
      throw new TypeError('Hosted SQLite accepts memory snapshots only');
    this.database = new SQL.Database(source instanceof Uint8Array ? source : undefined);
    this.initialSchema = this.prepare('PRAGMA schema_version').get().schema_version;
    this.initialVersion = this.prepare('PRAGMA user_version').get().user_version;
  }
  exec(sql) {
    this.database.exec(sql);
  }
  prepare(sql) {
    const read = (values, many) => {
      const statement = this.database.prepare(sql);
      try {
        statement.bind(bindValues(values));
        const rows = [];
        while (statement.step()) {
          const row = statement.getAsObject();
          if (!many) return row;
          rows.push(row);
        }
        return many ? rows : undefined;
      } finally {
        statement.free();
      }
    };
    return {
      get: (...values) => read(values, false),
      all: (...values) => read(values, true),
      run: (...values) => {
        this.database.run(sql, bindValues(values));
        const changes = this.database.getRowsModified();
        const [
          {
            values: [[lastInsertRowid]],
          },
        ] = this.database.exec('SELECT last_insert_rowid()');
        return { changes, lastInsertRowid };
      },
    };
  }
  snapshot() {
    return this.database.export();
  }
  hasChanges() {
    return (
      this.prepare('SELECT total_changes() AS count').get().count > 0 ||
      this.prepare('PRAGMA schema_version').get().schema_version !== this.initialSchema ||
      this.prepare('PRAGMA user_version').get().user_version !== this.initialVersion
    );
  }
  close() {
    this.database?.close();
    this.database = null;
  }
}
