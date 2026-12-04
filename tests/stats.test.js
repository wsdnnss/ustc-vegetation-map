import { describe, expect, it } from 'vitest'
import { computeStats, loadSpeciesData } from '../scripts/stats.mjs'
import { checkDocStats } from '../scripts/check-doc-stats.mjs'

describe('统计口径与文档一致性', () => {
  const stats = computeStats(loadSpeciesData())

  it('物种、点位与实地调查数量与数据一致', () => {
    expect(stats.total).toBeGreaterThan(0)
    expect(stats.recorded + stats.pending).toBe(stats.total)
    expect(stats.points).toBeGreaterThan(0)
    expect(stats.surveyPoints).toBeGreaterThan(0)
    expect(stats.examplePoints).toBe(stats.points - stats.surveyPoints)
    expect(stats.levelCounts.A + stats.levelCounts.B + stats.levelCounts.D).toBe(stats.points)
  })

  it('README 与 PROJECT-CONTEXT 的统计数字与 species.json 一致', () => {
    const { errors } = checkDocStats()
    expect(errors).toEqual([])
  })
})
