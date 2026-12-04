/**
 * 校验 README / PROJECT-CONTEXT 中的统计数字是否与 species.json 一致。
 * 用法：pnpm run check:docs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { computeStats, loadSpeciesData } from './stats.mjs'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

export function checkDocStats({ baseDir = root } = {}) {
  const stats = computeStats(loadSpeciesData(path.join(baseDir, 'src/data/species.json')))
  const checks = [
    {
      file: 'README.md',
      patterns: [
        `已记录 ${stats.recorded} 种`,
        `待核实 ${stats.pending} 种`,
        `共 ${stats.points} 个分布点`,
        `其中 ${stats.surveyPoints} 个为实地调查点`
      ]
    },
    {
      file: 'PROJECT-CONTEXT.md',
      patterns: [
        `已记录 ${stats.recorded} / 待核实 ${stats.pending}`,
        `共 ${stats.points} 个分布点，其中 ${stats.surveyPoints} 个为实地调查点`,
        `${stats.pending} 种是候选清单`,
        `${stats.points} 个分布点中 ${stats.surveyPoints} 个为实地调查`
      ]
    }
  ]

  const errors = []
  for (const check of checks) {
    const file = path.join(baseDir, check.file)
    let text = ''
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch (e) {
      errors.push(`${check.file} 无法读取：${e.message}`)
      continue
    }
    for (const pattern of check.patterns) {
      if (!text.includes(pattern)) {
        errors.push(`${check.file} 缺少统计口径「${pattern}」`)
      }
    }
  }
  return { stats, errors }
}

const entry = process.argv[1]
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const { stats, errors } = checkDocStats()
  console.log(
    `species.json：${stats.total} 种（已记录 ${stats.recorded} / 待核实 ${stats.pending}），${stats.points} 个分布点（实地调查 ${stats.surveyPoints}）`
  )
  if (errors.length) {
    console.log(`\n文档统计口径不一致 ${errors.length} 处：`)
    errors.forEach((e) => console.log(`  x ${e}`))
    process.exit(1)
  }
  console.log('文档统计口径一致')
}
