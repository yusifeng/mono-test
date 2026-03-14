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
  const pkgPath = join(packagesDir, 'utils', 'package.json')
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

const semverRe = /^\d+\.\d+\.\d+(-[\w.]+)?$/

async function main() {
  let targetVersion = process.argv[2]
  const skipGit = process.argv.includes('--no-git')
  const doPublish = process.argv.includes('--publish')

  if (!targetVersion) {
    const current = getCurrentVersion()
    console.log(`当前版本: ${current}`)
    targetVersion = await ask(`新版本 (例 1.0.1): `)
  }

  if (!semverRe.test(targetVersion)) {
    console.error('无效版本号，需符合 x.y.z')
    process.exit(1)
  }

  console.log(`\n发布 v${targetVersion}\n`)
  updateVersions(targetVersion)

  console.log('\n更新 lockfile...')
  run('pnpm install')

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
