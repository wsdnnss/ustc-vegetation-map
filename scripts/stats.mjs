/**
 * 统计数据唯一来源：从 src/data/species.json 计算物种数、点位数与数据等级。
 * 文档校验（scripts/check-doc-stats.mjs）与测试均复用这里的口径。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
export const speciesFile = path.join(root, 'src/data/species.json')

export function loadSpeciesData(file = speciesFile) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  return JSON.parse(raw)
}

function pointLevel(point) {
  if (point?.source === '公开资料整理') return 'C'
  if (point?.source === '实地调查' || point?.measured === true) {
    const accuracy = String(point?.coordAccuracy || '')
    return point?.plotId || /地块/.test(accuracy) ? 'B' : 'A'
  }
  return 'D'
}

export function computeStats(data) {
  const species = Array.isArray(data?.species) ? data.species : []
  const points = []
  for (const s of species) {
    for (const p of s.points || []) points.push(p)
  }

  const recorded = species.filter((s) => (s.points || []).length > 0).length
  const levelCounts = { A: 0, B: 0, C: 0, D: 0 }
  for (const p of points) levelCounts[pointLevel(p)] += 1
  // 没有点位的物种属于 C 级候选清单
  levelCounts.C += species.length - recorded

  const surveyPoints = points.filter((p) => p.source === '实地调查').length
  return {
    total: species.length,
    recorded,
    pending: species.length - recorded,
    points: points.length,
    surveyPoints,
    examplePoints: points.length - surveyPoints,
    levelCounts
  }
}

const entry = process.argv[1]
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const stats = computeStats(loadSpeciesData())
  console.log(`数据文件：${speciesFile}`)
  console.log(
    `物种 ${stats.total} 种（已记录 ${stats.recorded} / 待核实 ${stats.pending}），分布点 ${stats.points} 个（实地调查 ${stats.surveyPoints} / 示例 ${stats.examplePoints}）`
  )
  console.log(
    `数据等级：A ${stats.levelCounts.A} 个点位 · B ${stats.levelCounts.B} 个点位 · C ${stats.levelCounts.C} 个物种 · D ${stats.levelCounts.D} 个点位`
  )
}
