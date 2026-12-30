import { z } from 'zod'
import {
  PersonalitySchema,
  traits,
  type CitizenPersona,
  type GrayTestConfig,
  type Personality,
  type PersonalityEdits,
  type Profile,
} from '../domain'
import { citizenById, getCitizens } from './generator'

export const dimensions = [
  ...traits,
  'patienceSeconds',
  'bugSensitivity',
  'clutterTolerance',
  'motionTolerance',
] as const
export type Dimension = (typeof dimensions)[number]
export const DescriptionSchema = z.strictObject({
  text: z.string().trim().min(1).max(500),
  base: PersonalitySchema.optional(),
})
export const InterpretationSchema = z.strictObject({
  values: PersonalitySchema,
  signals: z.array(z.enum(dimensions)).max(dimensions.length),
})
export function personalityOf(p: Personality): Personality {
  const { big5, patienceSeconds, bugSensitivity, clutterTolerance, motionTolerance } = p
  return { big5: { ...big5 }, patienceSeconds, bugSensitivity, clutterTolerance, motionTolerance }
}
export function bounds(key: Dimension): readonly [number, number] {
  if (key === 'patienceSeconds') return [3, 60]
  return isBigFive(key) ? [0, 100] : [1, 10]
}
function isBigFive(key: Dimension): key is (typeof traits)[number] {
  return traits.some((trait) => trait === key)
}
export function valueOfTrait(p: Personality, key: Dimension) {
  return isBigFive(key) ? p.big5[key] : p[key]
}
export function setTrait(p: Personality, key: Dimension, value: number) {
  const [lo, hi] = bounds(key)
  const n = Math.min(hi, Math.max(lo, Math.round(value)))
  if (isBigFive(key)) p.big5[key] = n
  else p[key] = n
}
type Focus = Pick<Profile, 'category' | 'adaptive'>
type Context = Pick<GrayTestConfig, 'profile' | 'personalities'>
const perspectives = ['speedFocus', 'detailFocus', 'clarityFocus', 'exploreFocus'] as const
export type Perspective = (typeof perspectives)[number]
export function perspectiveOf(p: CitizenPersona): Perspective {
  if (p.role === 'access' || p.motionTolerance === 1) return 'clarityFocus'
  if (p.patienceSeconds < 9) return 'speedFocus'
  if (p.bugSensitivity > 8 || p.role === 'qa') return 'detailFocus'
  if (p.big5.openness > 65 || p.role === 'creator') return 'exploreFocus'
  return perspectives[p.story % 4]!
}
// Task context changes the way a citizen approaches a particular test.
// The same person keeps their biography, device, role and underlying identity.
const deltas: Record<Profile['category'], Partial<Record<Dimension, number>>> = {
  general: {},
  saas: { conscientiousness: 9, openness: -3, bugSensitivity: 1.3, clutterTolerance: 1.2 },
  shop: { conscientiousness: 6, neuroticism: 5, patienceSeconds: -5, clutterTolerance: -1.6 },
  education: { openness: 6, conscientiousness: 6, patienceSeconds: 6, motionTolerance: -1.3 },
  community: { extraversion: 10, agreeableness: 6, openness: 3, patienceSeconds: -3 },
  ai: { openness: 11, conscientiousness: 5, bugSensitivity: 1.3, patienceSeconds: 4 },
  portfolio: { openness: 10, extraversion: 3, clutterTolerance: -1.5, motionTolerance: 1.4 },
}
const changes = Object.fromEntries(
  Object.entries(deltas).map(([k, v]) => [k, Object.entries(v)]),
) as Record<Profile['category'], [Dimension, number][]>
export function contextualize(
  p: CitizenPersona,
  focus: Focus,
  edits?: PersonalityEdits,
): CitizenPersona {
  const edit = edits?.[p.id]
  if (edit) return { ...p, ...edit }
  if (!focus.adaptive || focus.category === 'general') return p
  // Stable, bounded variation per person. No common grade or outcome adjustment.
  const factor = 0.55 + ((p.story * 97) % 89) / 100
  const result = { ...p, big5: { ...p.big5 } }
  const perspective = perspectiveOf(p)
  for (const [dimension, d] of changes[focus.category]) {
    const sensitive =
      (perspective === 'speedFocus' && dimension === 'patienceSeconds') ||
      (perspective === 'detailFocus' &&
        (dimension === 'conscientiousness' || dimension === 'bugSensitivity')) ||
      (perspective === 'clarityFocus' &&
        (dimension === 'clutterTolerance' || dimension === 'motionTolerance')) ||
      (perspective === 'exploreFocus' && dimension === 'openness')
    setTrait(result, dimension, valueOfTrait(result, dimension) + d * factor * (sensitive ? 1.12 : 1))
  }
  return result
}

const contexts = new Map<Profile['category'], CitizenPersona[]>()
export function citizensFor(focus: Focus, edits?: PersonalityEdits) {
  let pool = getCitizens()
  if (focus.adaptive && focus.category !== 'general') {
    const category = focus.category
    let cached = contexts.get(category)
    if (!cached) {
      cached = pool.map((p) => contextualize(p, focus))
      if (contexts.size >= 2) contexts.delete(contexts.keys().next().value!)
      contexts.set(category, cached)
    }
    pool = cached
  }
  if (!edits || !Object.keys(edits).length) return pool
  const next = pool.slice()
  for (const [id, values] of Object.entries(edits)) {
    const original = citizenById(id)
    if (original) next[Number(id.slice(3)) - 1] = { ...original, ...values }
  }
  return next
}
export function reportCitizen(id: string, config: Context) {
  const original = citizenById(id)
  return original && contextualize(original, config.profile, config.personalities)
}

// Transparent multilingual zero-key inference. Positive and negative cues
// are scoped to the matched dimension. Unrecognised input cannot change it.
type Rule = [Dimension, RegExp, RegExp]
const rules: Rule[] = [
  [
    'openness',
    /好奇|开放|富有创意|有创意|大胆|爱探索|喜欢探索|探索欲|敢于尝试|尝鲜|喜欢创新|喜欢新鲜|喜欢尝试|乐于尝试|追求新鲜|新事物|求知欲|勇于创新|新しいもの好き|冒険好き|\b(?:curious|creative|adventurous|open.minded|loves? exploring)\b/giu,
    /保守|谨慎尝新|守旧|习惯旧|讨厌变化|墨守成规|保守的|変化が苦手|\b(?:conservative|traditional|hates? change)\b/giu,
  ],
  [
    'conscientiousness',
    /认真|严谨|细心|细致|自律|细腻|追求完美|有计划|注重质量|井井有条|仔细|执着|负责|有条理|谨慎|细节|完美主义|一丝不苟|慎重|几帳面|真面目|丁寧|\b(?:careful|meticulous|precise|organi[sz]ed|conscientious|diligent|perfectionist)\b/giu,
    /粗心|马虎|随性|散漫|丢三落四|冲动|大大咧咧|大ざっぱ|不注意|\b(?:careless|impulsive|disorgani[sz]ed|sloppy)\b/giu,
  ],
  [
    'extraversion',
    /外向|健谈|开朗|活泼|话多|社牛|善于社交|喜欢社交|爱社交|擅长社交|喜欢交流|热爱交流|热情|爱热闹|喜欢热闹|话痨|喜欢交朋友|喜欢与人交流|爱说话|爱分享|社交的|おしゃべり|外交的|明るい|\b(?:outgoing|extrovert(?:ed)?|extravert(?:ed)?|social|sociable|talkative)\b/giu,
    /内向|害羞|慢热|安静|独处|社恐|讨厌社交|不合群|寡言|沉默|独来独往|内気|内向的|人見知り|静か|\b(?:shy|quiet|introvert(?:ed)?|reserved)\b/giu,
  ],
  [
    'agreeableness',
    /温柔|友好|友善|体贴|随和|善良|和善|好相处|乐于助人|宽容|共情|包容|温和|優しい|親切|協調的|\b(?:kind|friendly|empathetic|cooperative|gentle|agreeable)\b/giu,
    /难相处|冷漠|强势|刻薄|固执|好斗|毒舌|苛刻|爱抬杠|頑固|攻撃的|冷たい|\b(?:hostile|stubborn|argumentative|critical|harsh)\b/giu,
  ],
  [
    'neuroticism',
    /容易紧张|紧张|焦虑|急躁|易怒|暴躁|爱生气|容易生气|脾气火爆|情绪化|容易烦躁|多虑|容易烦|急性子|脾气差|烦躁|容易崩溃|玻璃心|容易担心|心配性|不安|短気|イライラ|\b(?:nervous|anxious|irritable|moody|stressed)\b/giu,
    /冷静|沉稳|沉着|情绪稳定|平静|镇定|淡定|心态好|从容|乐观|落ち着|穏やか|冷静|\b(?:calm|relaxed|stable|composed|optimistic)\b/giu,
  ],
  [
    'patienceSeconds',
    /耐心(?!(?:很)?(?:差|低|不足|不好))|耐性好|能等|愿意等|慢性子|慢悠悠|从容|気長|忍耐強い|待てる|\b(?:patient|willing to wait)\b/giu,
    /急性子|没(?:有)?耐性|不想等|等不了|等不及|耐心(?:很)?(?:差|低|不足|不好)|不耐烦|急躁|心急|赶时间|讨厌等待|讨厌加载|急脾气|せっかち|短気|待てない|\b(?:impatient|hates? waiting|in a hurry)\b/giu,
  ],
  [
    'bugSensitivity',
    /挑剔|挑刺|完美主义|零容忍|吹毛求疵|找茬|容易发现|(?:错误|问题|故障|瑕疵|bug|报错|漏洞)[^不,，。]{0,4}敏感|バグに敏感|厳しい|\b(?:picky|demanding|perfectionist|bug.sensitive)\b/giu,
    /容错|能容忍错误|小问题无所谓|(?:错误|故障|bug|报错).{0,3}不敏感|ミスに寛容|\b(?:forgiving|tolerates errors)\b/giu,
  ],
  [
    'clutterTolerance',
    /喜欢密集|喜欢信息丰富|能接受复杂|喜欢复杂|喜欢杂乱|信息密度高|高密度|情報量が多い|dense (?:layout|pages?)/giu,
    /简洁|简约|极简|讨厌杂乱|讨厌复杂|干净清爽|怕乱|シンプル|ミニマル|\b(?:minimalist|uncluttered|hates? clutter)\b/giu,
  ],
  [
    'motionTolerance',
    /喜欢动(?:效|画)|喜欢特效|接受动画|爱动画|爱动效|炫酷|アニメが好き|\b(?:likes?|loves?) (?:motion|animations?)\b/giu,
    /晕动|怕晃|怕动效|动效眩晕|讨厌动(?:画|效)|害怕动效|减少动(?:效|画)|动画敏感|动效敏感|動きに敏感|アニメが苦手|\b(?:motion.sensitive|reduced motion|hates? animations?)\b/giu,
  ],
]
const numerals = '零一二三四五六七八九'
function secondsIn(text: string) {
  const candidates = text.matchAll(
    /(?<![\d.])(\d{1,3}|[一二两三四五六七八九十]{1,3})\s*(?:秒|s(?:ec(?:ond)?s?)?\b)/giu,
  )
  const m = Array.from(candidates).find((item) => {
    const before = text.slice(Math.max(0, item.index - 24), item.index)
    const after = text.slice(item.index + item[0].length, item.index + item[0].length + 15)
    // Duration of an animation, video or other activity is not a wait budget.
    if (/^\s*(?:的)?(?:动画|动效|特效|广告|短片|视频|アニメ|animations?|videos?)/iu.test(after))
      return false
    return (
      /(?:等|耐心|耐性|容忍|加载|延迟|响应|最多|上限|待ち時間|待機)[^，,。.!?、]{0,9}$/u.test(before) ||
      /(?:wait(?:ing|s)?|patience|tolerates?|timeout|delay)[^,.!?]{0,14}$/iu.test(before) ||
      /^(?:以内|まで|なら|間)?(?:待て|待つ|就走|就关|都等不了|就离开|后离开|\s*(?:of )?(?:waiting|delay|timeout))/iu.test(
        after,
      )
    )
  })
  if (!m) return
  const raw = m[1]!.replace('两', '二')
  if (/^\d+$/.test(raw)) return Number(raw)
  const [tens, units] = raw.split('十')
  return units === undefined
    ? numerals.indexOf(raw)
    : 10 * (tens ? numerals.indexOf(tens) : 1) + (units ? numerals.indexOf(units) : 0)
}

export function interpretPersonality(
  base: Personality,
  description: string,
): z.infer<typeof InterpretationSchema> {
  const text = description.normalize('NFKC').slice(0, 500)
  const values = personalityOf(base)
  const signals: Dimension[] = []
  for (const [dimension, positive, negative] of rules) {
    const [lo, hi] = bounds(dimension)
    let intent = 0
    for (const [regex, sign] of [
      [positive, 1],
      [negative, -1],
    ] as const) {
      for (const match of text.matchAll(regex)) {
        const prefix = text.slice(Math.max(0, match.index - 15), match.index)
        const suffix = text.slice(match.index + match[0].length)
        const reverse =
          /(?:不(?:太|是|很|算|会|爱|喜欢|那么|怎么|够|愿意|擅长|太喜欢|是很|太有|太能|太善于)?|并非|没(?:有|什么)?|缺少|缺乏|欠缺|没有什么|無|非|あまり|(?:not|isn't|never|isn’t|no)\s+(?:very |really )?)$/iu.test(
            prefix,
          ) || /^(?:ではない|じゃない)/u.test(suffix)
        const intensity =
          /(?:特别|非常|十分|极其|极度|超级|超|极|非常有|特别有|とても|すごく|(?:extremely|very|really)\s+)$/iu.test(
            prefix,
          )
            ? 0.44
            : /(?:有点|有些|偏|稍微|略微|少し|やや|slightly\s+)$/iu.test(prefix)
              ? 0.16
              : 0.32
        intent += sign * (reverse ? -1 : 1) * intensity
      }
    }
    const seconds = dimension === 'patienceSeconds' ? secondsIn(text) : undefined
    if (!intent && seconds === undefined) continue
    const target = lo + (hi - lo) * (0.5 + Math.max(-0.47, Math.min(0.47, intent)))
    setTrait(values, dimension, seconds ?? target)
    signals.push(dimension)
  }
  return { values, signals }
}
