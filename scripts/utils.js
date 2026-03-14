/**
 * 仿 Vue 3 scripts/utils.js：获取可构建的包列表
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const packagesDir = path.join(root, 'packages')

export function getBuildTargets() {
  if (!fs.existsSync(packagesDir)) return []
  return fs.readdirSync(packagesDir).filter((name) => {
    const pkgDir = path.join(packagesDir, name)
    const pkgPath = path.join(pkgDir, 'package.json')
    if (!fs.statSync(pkgDir).isDirectory() || !fs.existsSync(pkgPath)) return false
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
    return typeof pkg.scripts?.build === 'string'
  })
}

export function fuzzyMatchTarget(inputList, allTargets) {
  if (!inputList.length) return allTargets
  const matched = []
  for (const input of inputList) {
    const re = new RegExp(input, 'i')
    for (const t of allTargets) {
      if (re.test(t)) matched.push(t)
    }
  }
  return [...new Set(matched)]
}

/** 返回所有可构建包按依赖关系的拓扑序（被依赖的在前），保证先 build utils 再 shared 再 todo */
export function getBuildOrder() {
  const allTargets = getBuildTargets()
  if (!allTargets.length) return []
  const depGraph = {}
  const pkgNames = new Set(allTargets)
  for (const name of allTargets) {
    const pkgPath = path.join(packagesDir, name, 'package.json')
    if (!fs.existsSync(pkgPath)) {
      depGraph[name] = []
      continue
    }
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    depGraph[name] = (deps && typeof deps === 'object')
      ? Object.keys(deps).filter((d) => d.startsWith('@my-monorepo-test-1/')).map((d) => d.replace(/^@my-monorepo-test-1\//, ''))
      : []
  }
  const order = []
  const visited = new Set()
  function visit(n) {
    if (visited.has(n)) return
    visited.add(n)
    for (const d of depGraph[n] || []) {
      if (pkgNames.has(d)) visit(d)
    }
    order.push(n)
  }
  for (const n of allTargets) visit(n)
  return order
}

/**
 * 根据 git diff 计算受影响的包（含依赖它们的包），按构建顺序返回
 * @param {string} baseRef - git 基准，如 HEAD 或 origin/main
 */
export function getAffectedPackages(baseRef) {
  const allTargets = getBuildTargets()
  if (!allTargets.length) return []

  const depGraph = {} // name -> [dep names] 当前包依赖的 workspace 包
  const pkgNames = new Set()
  for (const name of allTargets) {
    pkgNames.add(name)
    const pkgPath = path.join(packagesDir, name, 'package.json')
    if (!fs.existsSync(pkgPath)) {
      depGraph[name] = []
      continue
    }
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
    const deps = { ...pkg.dependencies, ...pkg.devDependencies }
    depGraph[name] = (deps && typeof deps === 'object')
      ? Object.keys(deps).filter((d) => d.startsWith('@my-monorepo-test-1/')).map((d) => d.replace(/^@my-monorepo-test-1\//, ''))
      : []
  }

  // 拓扑序：依赖在前
  const order = []
  const visited = new Set()
  function visit(n) {
    if (visited.has(n)) return
    visited.add(n)
    for (const d of depGraph[n] || []) {
      if (pkgNames.has(d)) visit(d)
    }
    order.push(n)
  }
  for (const n of allTargets) visit(n)

  let out
  try {
    out = execSync(`git diff --name-only ${baseRef}`, { encoding: 'utf-8', cwd: root })
  } catch {
    return allTargets
  }
  const files = out.trim() ? out.trim().split('\n') : []
  const changed = new Set()
  for (const f of files) {
    const m = f.match(/^packages\/([^/]+)\//)
    if (m) changed.add(m[1])
  }
  if (changed.size === 0) return []

  // 被依赖关系：谁依赖谁 -> 谁被谁依赖
  const dependents = {}
  for (const name of allTargets) {
    for (const d of depGraph[name] || []) {
      if (!dependents[d]) dependents[d] = []
      dependents[d].push(name)
    }
  }
  const affectedSet = new Set(changed)
  let queue = [...changed]
  while (queue.length) {
    const n = queue.shift()
    for (const dep of dependents[n] || []) {
      if (!affectedSet.has(dep)) {
        affectedSet.add(dep)
        queue.push(dep)
      }
    }
  }

  return order.filter((n) => affectedSet.has(n))
}
