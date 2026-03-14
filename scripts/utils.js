/**
 * 仿 Vue 3 scripts/utils.js：获取可构建的包列表
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
