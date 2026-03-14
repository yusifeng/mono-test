#!/usr/bin/env node
/**
 * 仿 Vue 3 scripts/build.js：由根目录统一调度各包构建
 * 用法: pnpm run build          # 构建所有有 build 脚本的包
 *       node scripts/build.js utils shared   # 只构建匹配的包
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { execSync } from 'node:child_process'
import { getBuildTargets, fuzzyMatchTarget } from './utils.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const { positionals } = parseArgs({ allowPositionals: true })
const allTargets = getBuildTargets()
const targets = fuzzyMatchTarget(positionals, allTargets)

if (!targets.length) {
  console.error('没有匹配到要构建的包')
  process.exit(1)
}

console.log('构建:', targets.join(', '))
for (const name of targets) {
  execSync(`pnpm --filter "./packages/${name}" run build`, {
    stdio: 'inherit',
    cwd: root,
  })
}
