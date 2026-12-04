import { apiRequest, isDiskMode } from './diskStore'

/**
 * 拍照识别人工反馈：优先写入本地数据服务（云盘 JSON），失败时回退浏览器本地。
 * 反馈只用于后续模型优化与误判分析，不上传照片。
 */
const KEY = 'ustc-veg-identify-feedback'
const MAX_RECORDS = 300

function readRaw() {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch (e) {
    return []
  }
}

export function loadIdentifyFeedback() {
  return readRaw()
}

/** 记录一条识别反馈；correct=true 表示用户确认识别正确 */
export async function saveIdentifyFeedback(entry) {
  const record = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    feedback: entry?.feedback === 'correct' ? 'correct' : 'wrong',
    speciesId: entry?.speciesId || '',
    name: entry?.name || '',
    latin: entry?.latin || '',
    confidence: Number(entry?.confidence) || 0,
    match: entry?.match || '',
    rejected: Boolean(entry?.rejected),
    reason: entry?.reason || '',
    imageCount: Number(entry?.imageCount) || 1
  }

  const list = readRaw()
  list.push(record)
  const next = list.slice(-MAX_RECORDS)
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY, JSON.stringify(next))
    }
  } catch (e) {
    // 隐私模式或空间不足时忽略，反馈仍然会在当前会话中返回
  }

  if (isDiskMode()) {
    try {
      await apiRequest('/identify-feedback', { method: 'POST', body: record })
    } catch (e) {
      console.warn('识别反馈写入数据服务失败，已保留在浏览器本地', e)
    }
  }
  return record
}

/** 本地反馈统计，供后续评估使用 */
export function identifyFeedbackSummary() {
  const list = readRaw()
  return {
    total: list.length,
    correct: list.filter((x) => x.feedback === 'correct').length,
    wrong: list.filter((x) => x.feedback === 'wrong').length,
    rejected: list.filter((x) => x.rejected).length
  }
}
