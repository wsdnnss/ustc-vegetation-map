import raw from '@/data/species.json'

export const campus = raw.meta
export const speciesList = raw.species

/** 按 id 获取物种 */
export function getSpeciesById(id) {
  return speciesList.find((s) => s.id === id)
}

/** 全部科名（去重排序），用于筛选下拉 */
export function allFamilies() {
  return [...new Set(speciesList.map((s) => s.family))].sort()
}

/** 1-12 月 */
export function allMonths() {
  return Array.from({ length: 12 }, (_, i) => i + 1)
}

/**
 * 生成物种封面图 URL。
 * 优先使用数据里的 imageUrl（放本地图片后可填 '/images/xxx.jpg'）；
 * 否则依据 imagePrompt 走平台文生图接口，避免出现空白图。
 */
export function speciesImage(species) {
  if (!species) return ''
  if (species.imageUrl) return species.imageUrl
  const prompt =
    species.imagePrompt ||
    `${species.nameLatin || species.nameCn} plant, botanical photography, natural light`
  return `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    prompt
  )}&image_size=landscape_4_3`
}

/** 拉平所有分布点，供地图渲染/统计使用 */
export function allPoints() {
  const out = []
  for (const s of speciesList) {
    for (const p of s.points || []) {
      out.push({
        lat: p.lat,
        lng: p.lng,
        location: p.location,
        speciesId: s.id,
        nameCn: s.nameCn,
        family: s.family
      })
    }
  }
  return out
}

/** 两点间近似距离（米），校园尺度内足够 */
export function metersBetween(a, b) {
  const latScale = 111320
  const lngScale = latScale * Math.cos((a.lat * Math.PI) / 180)
  return Math.hypot((a.lat - b.lat) * latScale, (a.lng - b.lng) * lngScale)
}

/**
 * 判断两个地点名是否指同一处：
 * 去掉空白与括注后相同，或一方包含另一方（如「中区景观水池」与「中区景观水池（西岸）」）。
 */
export function samePlaceName(a, b) {
  const clean = (s) =>
    String(s || '')
      .replace(/[\s（）()【】\[\]]/g, '')
      .trim()
  const x = clean(a)
  const y = clean(b)
  if (!x || !y) return false
  if (x === y) return true
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  return short.length >= 3 && long.includes(short)
}

/**
 * 把同一位置的点位合并成一组。
 * 校园内同一花坛常记录多种植物：默认 8 m 内视为同一位置；
 * 示例坐标有 ±50 m 误差，同一地名（含「（西岸）」这类细分写法）也视为同一位置，
 * 避免标记重叠后只能点到最上面一个。
 */
export function groupPointsByLocation(points, radiusMeters = 8) {
  const groups = []
  for (const p of points) {
    const hits = groups.filter((g) =>
      g.points.some(
        (q) => metersBetween(q, p) <= radiusMeters || samePlaceName(q.location, p.location)
      )
    )
    if (!hits.length) {
      groups.push({ lat: p.lat, lng: p.lng, points: [p] })
      continue
    }
    // 新点位可能同时连接多个已有分组，合并为一组
    const [first, ...rest] = hits
    first.points.push(p)
    for (const g of rest) {
      first.points.push(...g.points)
      groups.splice(groups.indexOf(g), 1)
    }
  }
  return groups
}

/** 判断某物种是否在指定月份开花 */
export function bloomsIn(species, month) {
  if (!month) return true
  return (species.bloomMonths || []).includes(Number(month))
}

/**
 * 从 fruitText（如「8–11 月」「次年 3–4 月」）解析果期月份。
 * 「次年成熟」「少见结果」等无具体月份的文案返回空数组。
 */
export function fruitMonthsOf(species) {
  const text = species?.fruitText || ''
  if (!text) return []
  const months = new Set()
  const re = /(\d{1,2})\s*(?:[–—\-~～至]\s*(\d{1,2}))?\s*月/g
  let m
  while ((m = re.exec(text))) {
    const start = Number(m[1])
    const end = m[2] ? Number(m[2]) : start
    if (start < 1 || start > 12) continue
    for (let i = start; i <= Math.min(end, 12); i++) months.add(i)
  }
  return [...months].sort((a, b) => a - b)
}

/** 判断某物种是否在指定月份结果 */
export function fruitsIn(species, month) {
  if (!month) return true
  return fruitMonthsOf(species).includes(Number(month))
}

/** 四季划分（按阳历月份） */
export const SEASONS = [
  { key: 'spring', label: '春', months: [3, 4, 5], note: '新芽与花期最集中的季节，校园里几乎每周都有新的花开。' },
  { key: 'summer', label: '夏', months: [6, 7, 8], note: '绿荫最浓的时节，水生植物与夏季观花植物进入盛期。' },
  { key: 'autumn', label: '秋', months: [9, 10, 11], note: '果实成熟、秋叶变色，是观察果期与叶色变化的好时候。' },
  { key: 'winter', label: '冬', months: [12, 1, 2], note: '常绿树与冬花植物构成校园的主要色彩，适合观察树形与叶。' }
]

/** 由月份取季节 */
export function seasonOf(month) {
  const m = Number(month)
  return SEASONS.find((s) => s.months.includes(m)) || SEASONS[0]
}

/** 是否有校园分布点位（已记录 / 待核实 的区分依据） */
export function hasPoints(species) {
  return (species.points || []).length > 0
}

/** 生活型归类规则（顺序敏感） */
const CATEGORY_RULES = [
  { name: '水生', test: (h) => h.includes('水生') },
  { name: '竹类', test: (h) => h.includes('竹') },
  { name: '蕨类', test: (h) => h.includes('蕨') },
  { name: '藤本', test: (h) => h.includes('藤本') },
  { name: '灌木', test: (h) => h.includes('灌木') },
  { name: '乔木', test: (h) => h.includes('乔木') },
  { name: '草本', test: (h) => h.includes('草本') }
]

/** 由 habit 推导类别 */
export function categoryOf(species) {
  const h = species?.habit || ''
  for (const r of CATEGORY_RULES) if (r.test(h)) return r.name
  return '其他'
}

/** 全部类别 */
export function allCategories() {
  return [...new Set(speciesList.map(categoryOf))]
}

/** 已记录（有分布点）的物种数 */
export function recordedCount() {
  return speciesList.filter(hasPoints).length
}

/** 别名数组（缺省为空数组） */
export function aliasesOf(species) {
  return species?.alias || []
}

/** 参考文献（来自 meta.reference） */
export const reference = raw.meta.reference || null

/** 数据分级说明（来自 meta.dataNotice） */
export const dataNotice = raw.meta.dataNotice || ''

/**
 * 数据可信度四级体系（A > B > C > D）：
 * - A 实地精确调查：source=实地调查，且坐标不是地块中心（如有 ±3 m 等精度说明）
 * - B 实地调查（地块中心）：source=实地调查，坐标为所属地块中心 / 带 plotId
 * - C 公开资料整理：候选中尚无校园点位
 * - D 示例数据：演示用近似坐标，未实测
 */
export const DATA_LEVELS = {
  A: {
    key: 'A',
    label: '实地精确调查',
    short: 'A 级·精确实测',
    badge: 'A 级实测',
    color: '#2e7d32',
    hollow: false,
    note: '点位来自实地调查且精度较高，可作为校园植物分布的可靠参考。'
  },
  B: {
    key: 'B',
    label: '实地调查（地块中心）',
    short: 'B 级·地块中心',
    badge: 'B 级地块中心',
    color: '#2e7d32',
    hollow: true,
    note: '点位来自实地调查，但坐标为所属地块中心，不代表单株位置。'
  },
  C: {
    key: 'C',
    label: '公开资料整理',
    short: 'C 级·资料整理',
    badge: 'C 级资料',
    color: '#1565c0',
    hollow: true,
    note: '该物种来自公开资料整理的候选清单，尚未在校园内定位，需实地确认。'
  },
  D: {
    key: 'D',
    label: '示例数据',
    short: 'D 级·示例坐标',
    badge: 'D 级示例',
    color: '#8a9a90',
    hollow: false,
    note: '分布点为演示用近似坐标（约 ±50 m），未实测，不可作为专业依据。'
  }
}

/** 等级排序：数字越小越可靠 */
export const DATA_LEVEL_ORDER = { A: 0, B: 1, C: 2, D: 3 }

/** 兼容旧的 measured / source 字段，归一化数据来源 */
export function pointSource(point) {
  if (point?.source === '公开资料整理') return '公开资料整理'
  if (point?.source === '实地调查' || point?.measured === true) return '实地调查'
  return '示例坐标'
}

/** 单个点位的数据等级 */
export function dataLevelOfPoint(point) {
  const source = pointSource(point)
  if (source === '公开资料整理') return DATA_LEVELS.C
  if (source === '实地调查') {
    const accuracy = String(point?.coordAccuracy || '')
    const plotLevel = Boolean(point?.plotId) || /地块/.test(accuracy)
    return plotLevel ? DATA_LEVELS.B : DATA_LEVELS.A
  }
  return DATA_LEVELS.D
}

/** 物种数据等级：取该物种全部点位中最高的一级 */
export function dataLevelOf(species) {
  const points = species?.points || []
  if (!points.length) return DATA_LEVELS.C

  const counts = { A: 0, B: 0, C: 0, D: 0 }
  let best = DATA_LEVELS.D
  for (const p of points) {
    const level = dataLevelOfPoint(p)
    counts[level.key] += 1
    if (DATA_LEVEL_ORDER[level.key] < DATA_LEVEL_ORDER[best.key]) best = level
  }
  return { ...best, counts, total: points.length }
}

/** 单个点位的完整溯源信息，缺失字段用保守默认值补齐 */
export function pointProvenance(point) {
  if (!point) {
    return {
      source: '示例坐标',
      coordAccuracy: '示例坐标（约 ±50 m，未实测）',
      collector: '',
      surveyDate: '',
      photoVerified: false,
      verificationStatus: '示例数据',
      level: DATA_LEVELS.D
    }
  }
  const source = pointSource(point)
  const level = dataLevelOfPoint(point)
  return {
    source,
    coordAccuracy:
      point.coordAccuracy ||
      (source === '实地调查' ? '实地调查点位' : '示例坐标（约 ±50 m，未实测）'),
    collector: point.collector || '',
    surveyDate: point.surveyDate || '',
    photoVerified: point.photoVerified === true,
    verificationStatus:
      point.verificationStatus || (source === '实地调查' ? '待补充核验信息' : '示例数据'),
    level
  }
}

/** 单个点位的精度说明 */
export function pointAccuracyText(point) {
  return pointProvenance(point).coordAccuracy
}

/** 单个点位的调查信息摘要，供弹窗 / 详情页展示 */
export function pointProvenanceText(point) {
  const p = pointProvenance(point)
  const parts = []
  if (p.collector) parts.push(`调查：${p.collector}`)
  if (p.surveyDate) parts.push(p.surveyDate)
  if (p.verificationStatus) parts.push(p.verificationStatus)
  if (p.photoVerified) parts.push('照片已核验')
  return parts.join(' · ')
}


/**
 * 统一检索文本：中文名 / 学名 / 别名 / 科属 / 标签 / 描述 / 识别特征 / 学名来源。
 * 供列表页与地图页的关键词搜索复用，保证各处检索口径一致。
 */
export function searchText(species) {
  return [
    species.nameCn,
    species.nameLatin,
    (species.alias || []).join(' '),
    species.family,
    species.genus,
    (species.tags || []).join(' '),
    species.description,
    species.identify,
    species.nameOrigin
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}
