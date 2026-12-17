import { mkdir, writeFile } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'

const gzipAsync = promisify(gzip)
const PAGE_SIZE = 1000
const TABLES = ['cards', 'review_log']

function apiHeaders(secretKey) {
  return {
    apikey: secretKey,
    // Supabase's newer sb_secret keys must not be sent as bearer JWTs.
    ...(secretKey.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${secretKey}` }),
  }
}

export async function fetchTable(table, { url, secretKey, fetchImpl = fetch }) {
  const rows = []
  let offset = 0

  while (true) {
    const endpoint = new URL(`/rest/v1/${table}`, url)
    endpoint.searchParams.set('select', '*')
    endpoint.searchParams.set('order', 'id.asc')

    const response = await fetchImpl(endpoint, {
      headers: {
        ...apiHeaders(secretKey),
        Range: `${offset}-${offset + PAGE_SIZE - 1}`,
        'Range-Unit': 'items',
      },
    })

    if (!response.ok) {
      const errorPayload = await response.json().catch(() => null)
      const errorCode = typeof errorPayload?.code === 'string' ? `${errorPayload.code}: ` : ''
      const errorMessage = typeof errorPayload?.message === 'string'
        ? errorPayload.message.replaceAll(secretKey, '[redacted]').slice(0, 240)
        : 'No error detail returned'
      throw new Error(
        `Supabase export for ${table} failed with HTTP ${response.status} (${errorCode}${errorMessage})`,
      )
    }

    const page = await response.json()
    if (!Array.isArray(page)) {
      throw new Error(`Supabase export for ${table} returned an invalid response`)
    }

    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
    offset += page.length
  }
}

export async function createBackup({ url, secretKey, now = new Date(), fetchImpl = fetch }) {
  if (!url || !secretKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required')
  }

  const tables = Object.fromEntries(
    await Promise.all(
      TABLES.map(async (table) => [table, await fetchTable(table, { url, secretKey, fetchImpl })]),
    ),
  )

  const data = {
    format_version: 1,
    backed_up_at: now.toISOString(),
    source_project_ref: new URL(url).hostname.split('.')[0],
    row_counts: Object.fromEntries(TABLES.map((table) => [table, tables[table].length])),
    tables,
  }

  return {
    filename: `flashcards-${now.toISOString().replaceAll(':', '').replaceAll('-', '').replace(/\.\d{3}Z$/, 'Z')}.json.gz`,
    compressed: await gzipAsync(Buffer.from(`${JSON.stringify(data)}\n`)),
    data,
  }
}

async function main() {
  const outputDir = resolve(process.env.BACKUP_OUTPUT_DIR ?? 'backups')
  const backup = await createBackup({
    url: process.env.SUPABASE_URL,
    secretKey: process.env.SUPABASE_SECRET_KEY,
  })

  await mkdir(outputDir, { recursive: true })
  const outputPath = resolve(outputDir, basename(backup.filename))
  await writeFile(outputPath, backup.compressed, { flag: 'wx' })
  console.log(
    `Backup created: ${outputPath} (cards=${backup.data.row_counts.cards}, review_log=${backup.data.row_counts.review_log})`,
  )
}

const scriptPath = fileURLToPath(import.meta.url)
if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  main().catch((error) => {
    console.error(`Backup failed: ${error.message}`)
    process.exitCode = 1
  })
}
