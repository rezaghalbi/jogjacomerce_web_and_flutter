// Postgres adapter dengan API kompatibel `mysql2/promise`.
//
// Tujuan: memindahkan seluruh backend ke Supabase Postgres tanpa menulis ulang
// 40+ call site. Semua `connection.execute(sql, params)` lama tetap bekerja:
//   - placeholder `?` otomatis dikonversi menjadi `$1, $2, ...`
//   - SELECT mengembalikan `[rows, fields]`
//   - INSERT/UPDATE/DELETE mengembalikan `[OkPacket, fields]` (ada `insertId` & `affectedRows`)
//
// Catatan: ini lapisan transisi, bukan gaya final. Konversi bertahap ke
// `pool.query()` + `RETURNING` bisa dilakukan per model kapan saja.

const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL || '';

if (!connectionString) {
  console.warn('[db] DATABASE_URL belum diset — koneksi database akan gagal.');
}

const isLocalHost = /(^|@|\/\/)(localhost|127\.0\.0\.1)(:|\/|$)/i.test(connectionString);

const pool = new Pool({
  connectionString,
  ssl: connectionString && !isLocalHost ? { rejectUnauthorized: false } : false,
  max: Number(process.env.PG_POOL_MAX || 3),
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

/**
 * Ubah placeholder `?` menjadi `$n`, dengan menghormati string literal
 * dan komentar agar tanda tanya di dalamnya tidak ikut diubah.
 */
function toPgPlaceholders(sql) {
  let out = '';
  let index = 0;
  let state = 'normal'; // normal | single | double | line | block

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (state === 'normal') {
      if (ch === "'") {
        state = 'single';
        out += ch;
        continue;
      }
      if (ch === '"') {
        state = 'double';
        out += ch;
        continue;
      }
      if (ch === '-' && next === '-') {
        state = 'line';
        out += ch;
        continue;
      }
      if (ch === '/' && next === '*') {
        state = 'block';
        out += ch;
        continue;
      }
      if (ch === '?') {
        index += 1;
        out += `$${index}`;
        continue;
      }
      out += ch;
      continue;
    }

    if (state === 'single') {
      if (ch === '\\' && next) {
        out += ch + next;
        i += 1;
        continue;
      }
      if (ch === "'") {
        if (next === "'") {
          out += ch + next;
          i += 1;
          continue;
        }
        state = 'normal';
      }
      out += ch;
      continue;
    }

    if (state === 'double') {
      if (ch === '"') state = 'normal';
      out += ch;
      continue;
    }

    if (state === 'line') {
      if (ch === '\n') state = 'normal';
      out += ch;
      continue;
    }

    // state === 'block'
    if (ch === '*' && next === '/') {
      out += ch + next;
      i += 1;
      state = 'normal';
      continue;
    }
    out += ch;
  }

  return out;
}

function isSelect(sql) {
  const head = sql.replace(/^\s*(?:\/\*[\s\S]*?\*\/\s*)*/, '').toLowerCase();
  return head.startsWith('select') || head.startsWith('with') || head.startsWith('show') || head.startsWith('explain');
}

function pickInsertId(row) {
  if (!row || typeof row !== 'object') return 0;
  const keys = Object.keys(row);
  const idKey = keys.find((k) => k.endsWith('_id')) || keys.find((k) => k === 'id');
  return idKey ? row[idKey] : 0;
}

async function run(client, sqlText, params) {
  let sql = toPgPlaceholders(String(sqlText));
  const values = Array.isArray(params) ? params : [];

  if (isSelect(sql)) {
    const res = await client.query(sql, values);
    return [res.rows, res.fields];
  }

  const isInsert = /^\s*insert\s/i.test(sql);
  if (isInsert && !/returning\s/i.test(sql)) {
    sql = `${sql} RETURNING *`;
  }

  const res = await client.query(sql, values);

  return [
    {
      affectedRows: res.rowCount,
      rowCount: res.rowCount,
      insertId: pickInsertId(res.rows && res.rows[0]),
      rows: res.rows,
    },
    res.fields,
  ];
}

/**
 * Mirip `mysql.createConnection()`. Client dari pool baru diambil saat query
 * pertama, lalu dikembalikan saat `end()` dipanggil.
 */
function createConnection() {
  let clientPromise = null;

  const getClient = () => {
    if (!clientPromise) clientPromise = pool.connect();
    return clientPromise;
  };

  const release = async () => {
    if (!clientPromise) return;
    const pending = clientPromise;
    clientPromise = null;
    try {
      const client = await pending;
      client.release();
    } catch (err) {
      console.error('[db] release error:', err.message);
    }
  };

  return {
    execute: async (sql, params) => run(await getClient(), sql, params),
    query: async (sql, params) => run(await getClient(), sql, params),
    async beginTransaction() {
      const client = await getClient();
      await client.query('BEGIN');
    },
    async commit() {
      const client = await getClient();
      await client.query('COMMIT');
    },
    async rollback() {
      const client = await getClient();
      await client.query('ROLLBACK');
    },
    release,
    end: release,
  };
}

module.exports = {
  createConnection,
  pool,
  query: async (sql, params) => {
    const client = await pool.connect();
    try {
      return await run(client, sql, params);
    } finally {
      client.release();
    }
  },
  execute: async (sql, params) => {
    const client = await pool.connect();
    try {
      return await run(client, sql, params);
    } finally {
      client.release();
    }
  },
  toPgPlaceholders,
  // Alias agar kode yang memanggil `mysql.createPool()` tetap jalan.
  createPool: () => createConnection(),
};
