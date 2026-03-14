#!/usr/bin/env node
/**
 * 仿 Vue 3 scripts/build.js：由根目录统一调度各包构建
 * 用法: pnpm run build              # 构建所有有 build 脚本的包
 *       pnpm run build --affected   # 只构建受本次改动影响的包（相对 HEAD）
 *       pnpm run build --affected origin/main   # 相对 origin/main 算 affected
 *       node scripts/build.js utils shared      # 只构建匹配的包
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { execSync } from 'node:child_process'
import { getBuildTargets, fuzzyMatchTarget, getAffectedPackages, getBuildOrder } from './utils.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { affected: { type: 'boolean', short: 'a' } },
})

let targets
if (values.affected) {
  const baseRef = positionals[0] || 'HEAD'
  targets = getAffectedPackages(baseRef)
  if (targets.length === 0) {
    console.log('没有受影响的包，跳过构建')
    process.exit(0)
  }
  console.log(`受影响的包 (相对 ${baseRef}):`, targets.join(', '))
} else {
  const allTargets = getBuildTargets()
  const matched = fuzzyMatchTarget(positionals, allTargets)
  if (!matched.length) {
    console.error('没有匹配到要构建的包')
    process.exit(1)
  }
  const order = getBuildOrder()
  targets = order.filter((n) => matched.includes(n))
  console.log('构建:', targets.join(', '))
}

for (const name of targets) {
  execSync(`pnpm --filter "./packages/${name}" run build`, {
    stdio: 'inherit',
    cwd: root,
  })
}
