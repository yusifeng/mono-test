#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'
import { createInterface } from 'readline'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const packagesDir = join(root, 'packages')

const run = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', cwd: root, ...opts })

function getCurrentVersion() {
  const pkgPath = join(root, 'package.json')
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
  return pkg.version
}

function updateVersions(version) {
  const rootPkgPath = join(root, 'package.json')
  const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf-8'))
  if (rootPkg.version != null) {
    rootPkg.version = version
    writeFileSync(rootPkgPath, JSON.stringify(rootPkg, null, 2) + '\n')
    console.log(`root -> ${version}`)
  }

  for (const name of readdirSync(packagesDir)) {
    const pkgPath = join(packagesDir, name, 'package.json')
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
      pkg.version = version
      writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
      console.log(`${pkg.name} -> ${version}`)
    } catch (_) {}
  }
}

function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close()
      resolve(answer.trim())
    })
  })
}

// 简单 semver 递增：1.0.0 -> patch 1.0.1, minor 1.1.0, major 2.0.0
function incVersion(current, type) {
  const parts = current.split('.').map(Number)
  if (parts.length < 3) return null
  if (type === 'patch') return `${parts[0]}.${parts[1]}.${parts[2] + 1}`
  if (type === 'minor') return `${parts[0]}.${parts[1] + 1}.0`
  if (type === 'major') return `${parts[0] + 1}.0.0`
  return null
}

const semverRe = /^\d+\.\d+\.\d+(-[\w.]+)?$/

async function main() {
  const args = process.argv.slice(2)
  const skipGit = args.includes('--no-git')
  const doPublish = args.includes('--publish')
  const positionals = args.filter((a) => !a.startsWith('--'))
  let targetVersion = positionals[0]

  if (!targetVersion) {
    const current = getCurrentVersion()
    const patch = incVersion(current, 'patch')
    const minor = incVersion(current, 'minor')
    const major = incVersion(current, 'major')
    console.log(`当前版本: ${current}\n`)
    console.log('  1) patch  ' + (patch ? `(${patch})` : ''))
    console.log('  2) minor  ' + (minor ? `(${minor})` : ''))
    console.log('  3) major  ' + (major ? `(${major})` : ''))
    console.log('  4) custom (手动输入)\n')
    const choice = await ask('选择 (1/2/3/4): ')
    if (choice === '1' && patch) targetVersion = patch
    else if (choice === '2' && minor) targetVersion = minor
    else if (choice === '3' && major) targetVersion = major
    else if (choice === '4') targetVersion = await ask('新版本 (例 1.0.1): ')
    else targetVersion = choice
  }

  if (!semverRe.test(targetVersion)) {
    console.error('无效版本号，需符合 x.y.z')
    process.exit(1)
  }

  console.log(`\n发布 v${targetVersion}\n`)
  updateVersions(targetVersion)

  console.log('\n更新 lockfile...')
  run('pnpm install')

  console.log('\n构建所有包...')
  run('pnpm run build')

  if (!skipGit) {
    console.log('\n提交并打 tag...')
    run('git add -A')
    run(`git commit -m "release: v${targetVersion}"`)
    run(`git tag v${targetVersion}`)
  }

  if (doPublish) {
    console.log('\n发布到 npm...')
    run('pnpm -r publish --access public --no-git-checks')
  }

  if (!skipGit && !doPublish) {
    console.log('\n本地完成。发布请执行: pnpm -r publish --access public')
  }
  if (!skipGit) {
    console.log('推送: git push && git push --tags')
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
