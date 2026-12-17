import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { test } from 'node:test'
import { createBackup, fetchTable } from './backup-supabase.mjs'

test('exports all pages in stable ID order with secret-key-compatible headers', async () => {
  const requests = []
  const fetchImpl = async (url, options) => {
    requests.push({ url: new URL(url), options })
    const start = Number(options.headers.Range.split('-')[0])
    return Response.json(
      start === 0
        ? Array.from({ length: 1000 }, (_, id) => ({ id: String(id).padStart(4, '0') }))
        : [{ id: '1000' }],
    )
  }

  const rows = await fetchTable('cards', {
    url: 'https://example.supabase.co',
    secretKey: 'sb_secret_test-key',
    fetchImpl,
  })

  assert.equal(rows.length, 1001)
  assert.equal(requests.length, 2)
  assert.equal(requests[0].url.searchParams.get('order'), 'id.asc')
  assert.equal(requests[0].options.headers.apikey, 'sb_secret_test-key')
  assert.equal(requests[0].options.headers.Authorization, undefined)
  assert.equal(requests[1].options.headers.Range, '1000-1999')
})

test('supports the legacy service-role JWT authorization header', async () => {
  const fetchImpl = async (_url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer legacy-service-role-jwt')
    return Response.json([])
  }

  await fetchTable('review_log', {
    url: 'https://example.supabase.co',
    secretKey: 'legacy-service-role-jwt',
    fetchImpl,
  })
})

test('reports Supabase error details without leaking the secret', async () => {
  await assert.rejects(
    fetchTable('cards', {
      url: 'https://example.supabase.co',
      secretKey: 'sb_secret_do-not-print',
      fetchImpl: async () => Response.json(
        { code: 'PGRST301', message: 'Invalid API key' },
        { status: 401 },
      ),
    }),
    /HTTP 401 \(PGRST301: Invalid API key\)/,
  )
})

test('creates a gzip archive with both tables and row counts', async () => {
  const fetchImpl = async (url) => {
    const table = new URL(url).pathname.split('/').at(-1)
    return Response.json(table === 'cards' ? [{ id: 'card-1' }] : [])
  }
  const now = new Date('2026-12-17T23:30:00.000Z')

  const backup = await createBackup({
    url: 'https://project-ref.supabase.co',
    secretKey: 'sb_secret_test-key',
    now,
    fetchImpl,
  })
  const data = JSON.parse(gunzipSync(backup.compressed).toString('utf8'))

  assert.equal(data.format_version, 1)
  assert.equal(data.source_project_ref, 'project-ref')
  assert.deepEqual(data.row_counts, { cards: 1, review_log: 0 })
  assert.equal(data.tables.cards[0].id, 'card-1')
  assert.match(backup.filename, /^flashcards-20261217T233000Z\.json\.gz$/)
})
