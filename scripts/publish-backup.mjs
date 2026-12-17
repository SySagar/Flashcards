import { readdir, rm, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join, basename } from 'node:path'
import { execFileSync } from 'node:child_process'

const MAX_SNAPSHOTS = 14
const BACKUP_NAME = /^flashcards-\d{8}T\d{6}Z\.json\.gz$/

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is required`)
  return value
}

function git(repositoryPath, args) {
  return execFileSync('git', ['-C', repositoryPath, ...args], { encoding: 'utf8' }).trim()
}

async function assertPrivateRepository(repository, token) {
  const response = await fetch(`https://api.github.com/repos/${repository}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  })

  if (!response.ok) {
    throw new Error(`Cannot verify backup repository visibility (GitHub HTTP ${response.status})`)
  }

  const details = await response.json()
  if (details.full_name?.toLowerCase() !== repository.toLowerCase() || details.private !== true) {
    throw new Error('Backup destination must be the configured private GitHub repository')
  }
}

async function publish() {
  const repository = required('BACKUP_REPOSITORY')
  const token = required('BACKUP_REPO_TOKEN')
  const repositoryPath = resolve(required('BACKUP_REPOSITORY_PATH'))
  const backupDirectory = resolve(process.env.BACKUP_OUTPUT_DIR ?? 'backups')

  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    throw new Error('BACKUP_REPOSITORY must use owner/repository format')
  }

  await assertPrivateRepository(repository, token)

  const remote = git(repositoryPath, ['remote', 'get-url', 'origin'])
  const expectedRemote = `https://github.com/${repository}.git`
  if (remote.replace(/\.git$/, '').toLowerCase() !== expectedRemote.replace(/\.git$/, '').toLowerCase()) {
    throw new Error('The checked-out backup repository does not match BACKUP_REPOSITORY')
  }

  const sourceNames = (await readdir(backupDirectory))
    .filter((name) => BACKUP_NAME.test(name))
    .sort()
  if (sourceNames.length === 0) throw new Error('No compressed backup files were found')

  const snapshots = new Map()
  const existingDirectory = join(repositoryPath, 'backups')
  const existingNames = await readdir(existingDirectory).catch(() => [])
  for (const name of existingNames.filter((entry) => BACKUP_NAME.test(entry))) {
    snapshots.set(name, await readFile(join(existingDirectory, name)))
  }
  for (const name of sourceNames) {
    snapshots.set(name, await readFile(join(backupDirectory, name)))
  }

  // Keep the 14 newest weekly backups in the current snapshot.
  const namesToKeep = [...snapshots.keys()].sort().slice(-MAX_SNAPSHOTS)
  const previousBranch = git(repositoryPath, ['branch', '--show-current'])
  if (!previousBranch) throw new Error('Backup repository checkout is detached')

  git(repositoryPath, ['switch', '--orphan', 'backup-snapshot'])
  const entries = await readdir(repositoryPath)
  await Promise.all(
    entries
      .filter((entry) => entry !== '.git')
      .map((entry) => rm(join(repositoryPath, entry), { recursive: true, force: true })),
  )

  const destinationDirectory = join(repositoryPath, 'backups')
  await mkdir(destinationDirectory, { recursive: true })
  for (const name of namesToKeep) {
    await writeFile(join(destinationDirectory, basename(name)), snapshots.get(name))
  }

  await writeFile(
    join(repositoryPath, 'README.md'),
    `# Flashcards backups\n\nPrivate rolling snapshots of the Flashcards Supabase data.\n\n` +
      `This branch is rewritten for each weekly run and retains the ${MAX_SNAPSHOTS} newest compressed exports under \`backups/\`. ` +
      `Each archive contains personal vocabulary and review history. Keep this repository private.\n\n` +
      `Restore instructions are maintained in the app repository README.\n`,
  )
  await writeFile(join(repositoryPath, '.gitignore'), '.DS_Store\n')

  git(repositoryPath, ['add', '--all'])
  git(repositoryPath, ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-m', `backup: ${new Date().toISOString().slice(0, 10)}`])
  git(repositoryPath, ['push', '--force', 'origin', 'HEAD:main'])

  console.log(`Published ${namesToKeep.length} compressed backups to private repository ${repository}`)
}

publish().catch((error) => {
  console.error(`Publishing backup failed: ${error.message}`)
  process.exitCode = 1
})
