import { readFile } from 'node:fs/promises'
import { gunzip } from 'node:zlib'
import { promisify } from 'node:util'

const gunzipAsync = promisify(gunzip)
const TABLES = ['cards', 'review_log']
const BATCH_SIZE = 200

function apiHeaders(secretKey) {
  return {
    apikey: secretKey,
    ...(secretKey.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${secretKey}` }),
  }
}

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is required`)
  return value
}

async function insertRows(table, rows, { url, secretKey, userId }) {
  let inserted = 0

  for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
    const batch = rows.slice(offset, offset + BATCH_SIZE).map((row) => ({
      ...row,
      user_id: userId,
    }))
    const endpoint = new URL(`/rest/v1/${table}?on_conflict=id`, url)
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        ...apiHeaders(secretKey),
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify(batch),
    })

    if (!response.ok) {
      throw new Error(`Restore into ${table} failed with HTTP ${response.status}`)
    }

    const restored = await response.json()
    if (!Array.isArray(restored) || restored.length !== batch.length) {
      throw new Error(`Restore into ${table} returned an unexpected row count`)
    }
    inserted += restored.length
  }

  return inserted
}

async function main() {
  if (process.env.RESTORE_CONFIRM_SCRATCH !== 'YES') {
    throw new Error('Set RESTORE_CONFIRM_SCRATCH=YES only when the target is a disposable scratch project')
  }

  const url = required('SUPABASE_URL')
  const secretKey = required('SUPABASE_SECRET_KEY')
  const userId = required('RESTORE_USER_ID')
  const backupPath = required('BACKUP_FILE')
  const compressed = await readFile(backupPath)
  const backup = JSON.parse((await gunzipAsync(compressed)).toString('utf8'))

  if (backup.format_version !== 1 || !backup.tables || !backup.row_counts) {
    throw new Error('Unsupported or invalid backup format')
  }

  const targetProjectRef = new URL(url).hostname.split('.')[0]
  if (targetProjectRef === backup.source_project_ref) {
    throw new Error('Refusing to restore into the source project; use a different scratch Supabase project')
  }

  for (const table of TABLES) {
    if (!Array.isArray(backup.tables[table]) || backup.tables[table].length !== backup.row_counts[table]) {
      throw new Error(`Backup ${table} rows do not match its recorded row count`)
    }
  }

  // Cards first because review_log.card_id references cards.id.
  for (const table of TABLES) {
    const restored = await insertRows(table, backup.tables[table], { url, secretKey, userId })
    console.log(`Restored ${table}: ${restored} rows`)
  }

  console.log(`Scratch restore test passed for backup from ${backup.backed_up_at}`)
}

main().catch((error) => {
  console.error(`Restore test failed: ${error.message}`)
  process.exitCode = 1
})
