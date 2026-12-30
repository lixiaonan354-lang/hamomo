import { categories, devices, roles, type Device, type Role, type Profile } from '../domain'
import { audiences } from '../personas/aligner'

type Category = Exclude<Profile['category'], 'general'>
type WordList<T extends string> = Record<T, string>
const marker: WordList<Category> = {
  education:
    'campus|school|university|classroom|curriculum|timetable|course|courses|e learning|elearning|education|lms|大学|校园|校園|课表|教务|课程|在线学习|在线教育|教育|学校|授業|時間割|キャンパス|講義|学習',
  shop: 'ecommerce|e commerce|storefront|shopping|shop|store|checkout|cart|basket|marketplace|电商|商城|购物|商品|结算|下单|网店|购物车|ストア|オンラインショップ|カート|通販|注文|購入',
  saas: 'saas|crm|erp|b2b|workspace|workspaces|dashboard|invoicing|team management|project management|testing platform|browser testing|collaboration software|analytics|云服务|工作台|团队协作|项目管理|项目协作|测试平台|客户管理|数据看板|仪表盘|業務管理|テストプラットフォーム|ダッシュボード|チーム管理|顧客管理',
  community:
    'community|social network|forum|forums|social feed|discussion board|社区|论坛|社交|同城交友|コミュニティ|掲示板|ソーシャル|フォーラム',
  ai: 'artificial intelligence|ai assistant|ai chat|ai agent|ai agents|ai tools|ai助手|ai应用|ai聊天|ai工具|aiアシスタント|chatbot|llm|copilot|generative ai|completions|embeddings|machine learning|生成式|人工智能|智能助手|大模型|文生图|智能问答|生成ai|チャットボット|機械学習|画像生成',
  portfolio:
    'portfolio|showreel|resume|personal site|case studies|个人主页|个人网站|作品集|个人简历|ポートフォリオ|制作実績|履歴書',
}
const hint: WordList<Category> = {
  education:
    'student|students|teacher|lesson|lessons|homework|syllabus|学习|选课|教学|学生|教师|作业|先生|教材|試験',
  shop: 'products|product catalog|orders|payment|payments|shipping|coupon|sku|refund|订单|支付|物流|优惠券|配送|決済|クーポン',
  saas: 'billing|reports|admin|team|teams|subscription|workflow|collaboration|管理后台|报表|订阅|团队|审批|分析ツール|ワークフロー|請求',
  community:
    'posts|threads|comment|comments|followers|social|帖子|发帖|关注|粉丝|评论|组队|投稿|フォロー|コメント',
  ai: 'ai|prompt|prompts|model inference|assistant|chat completion|chat completions|提示词|对话生成|智能体|推理服务|プロンプト|対話生成',
  portfolio:
    'about me|gallery|photography|my work|projects|摄影|设计案例|插画|独立设计师|作品|写真|自己紹介|ギャラリー',
}
const personas: WordList<Role> = {
  student: 'students|student|learners|学生|本科生|学习者|研究生|生徒|受講者',
  teacher: 'teachers|teacher|professors|faculty|教师|老师|教职工|导师|教員|先生',
  developer: 'developer|developers|engineer|程序员|开发者|工程师|エンジニア|開発者',
  designer: 'designers|designer|设计师|デザイナー',
  manager: 'managers|manager|product manager|产品经理|项目经理|管理者|マネージャー',
  operations: 'admin|operations|administration|运营|教务|管理员|行政|運営|管理者',
  parent: 'parents|parent|caregivers|家长|父母|监护人|保護者',
  creator: 'creators|creator|authors|创作者|博主|クリエイター',
  buyer: 'buyer|buyers|procurement|采购|バイヤー',
  freelancer: 'freelancer|freelancers|自由职业|独立工作者|フリーランス',
  access: 'screen reader|accessibility|无障碍|视障|スクリーンリーダー',
  qa: 'qa|testers|tester|quality assurance|测试人员|测试工程师|テスター',
}
const hardware: WordList<Device> = {
  android: 'mobile|android|手机|移动端|安卓|モバイル|スマホ',
  ios: 'mobile|iphone|ios|手机|移动端|苹果手机|モバイル|スマホ',
  mac: 'mac|macos|macbook|desktop|pc|电脑|桌面端|デスクトップ|パソコン',
  windows: 'windows|desktop|pc|电脑|桌面端|デスクトップ|パソコン',
  ipad: 'ipad|tablet|平板|タブレット',
}
const terms = [
  ...new Set(
    [marker, hint, personas, hardware].flatMap((dictionary) =>
      Object.values(dictionary).flatMap((words) => words.split('|')),
    ),
  ),
]
const wordsOf = (list: string, keys: Set<string>) => list.split('|').filter((key) => keys.has(key))
// Evidence is always a subset of this fixed, trilingual vocabulary. Never return
// user text, URLs, literal filenames, request examples or arbitrary page content.
export function keywords(text: string): string[] {
  const raw = text.slice(0, 32768).normalize('NFKC')
  const value = raw.toLowerCase().replaceAll('大学校园', '大学 校园')
  const latin =
    ' ' +
    (value + ' ' + raw.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()).replace(/[^a-z0-9]+/g, ' ') +
    ' '
  return terms.filter((word) =>
    /^[a-z ]+$/.test(word) ? latin.includes(' ' + word + ' ') : value.includes(word),
  )
}
export function locationKeywords(raw: string) {
  try {
    const url = new URL(raw)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return []
    // Hosting domain suffixes and query strings are not product descriptions.
    const name = url.hostname.split('.').slice(0, -1).join(' ')
    return keywords(name + ' ' + decodeURIComponent(url.pathname))
  } catch {
    return []
  }
}
export function fileKeywords(name: string) {
  return keywords(
    name
      .split(/[?#]/)[0]
      ?.replace(/[\\/]+$/, '')
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.[^.]*$/, '') ?? '',
  )
}
export type Recommendation = {
  category?: Category
  confidence: 'clear' | 'possible' | 'uncertain'
  evidence: string[]
  roles: Role[]
  devices: Device[]
  minAge: number
  maxAge: number
}
export function recommend(
  signals: readonly string[],
  description = '',
  primary: readonly string[] = [],
): Recommendation {
  const explicit = new Set(keywords(description))
  const heading = new Set(primary)
  const keys = new Set([...signals, ...explicit, ...heading])
  const weighted = (words: string[], weight: number) =>
    words.reduce((sum, w) => sum + weight * (explicit.has(w) ? 3 : heading.has(w) ? 2 : 1), 0)
  const ranking = categories
    .filter((category) => category !== 'general')
    .map((category) => {
      const primary = wordsOf(marker[category], keys)
      const extra = wordsOf(hint[category], keys)
      return {
        category,
        primary,
        score: weighted(primary, 5) + weighted(extra, 2),
        evidence: [...primary, ...extra],
      }
    })
    .sort((a, b) => b.score - a.score)
  const first = ranking[0]!,
    second = ranking[1]!
  const strong = first.primary.length > 0 || first.evidence.length > 1
  const ambiguous = !strong || first.score - second.score < 2
  const category = ambiguous ? undefined : first.category
  const explicitRoles = roles.filter((role) => wordsOf(personas[role], explicit).length)
  const pageRoles = roles.filter((role) => wordsOf(personas[role], keys).length)
  const direct = explicitRoles.length ? explicitRoles : pageRoles
  const defaults =
    category === 'education' &&
    ['大学', '校园', 'campus', 'university', 'キャンパス'].some((w) => keys.has(w))
      ? (['student', 'teacher', 'operations'] as Role[])
      : category
        ? audiences[category]
        : []
  // No demographic inference by name, branding or postcode. Use a user-supplied
  // adult range only, otherwise retain the entire available age range.
  const ages = description
    .normalize('NFKC')
    .match(/(?:^|\D)(\d{2})\s*(?:-|–|—|至|到|~|〜|to)\s*(\d{2})(?!\d)/i)
  const min = Number(ages?.[1]),
    max = Number(ages?.[2])
  const ageValid = min >= 18 && max <= 85 && min <= max
  const explicitDevices = devices.filter((d) => wordsOf(hardware[d], explicit).length)
  return {
    category,
    confidence: !category
      ? 'uncertain'
      : first.score >= 9 && first.score >= second.score * 1.5
        ? 'clear'
        : 'possible',
    evidence: [...new Set([...first.evidence, ...(ambiguous ? second.evidence : [])])].slice(0, 5),
    roles: direct.length ? direct : defaults.slice(),
    devices: explicitDevices.length
      ? explicitDevices
      : devices.filter((d) => wordsOf(hardware[d], keys).length),
    minAge: ageValid ? min : 18,
    maxAge: ageValid ? max : 85,
  }
}
