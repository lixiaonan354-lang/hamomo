import { locales, type CitizenPersona, type Locale } from '../domain'
type Words = readonly [string, string, string]
export function local(words: Words, locale: Locale) {
  return words[locales.indexOf(locale)]!
}
export const names = [
  ['Mina', '米娜', 'ミナ'],
  ['Omar', '奥马尔', 'オマル'],
  ['Theo', '西奥', 'テオ'],
  ['Nia', '妮娅', 'ニア'],
  ['Ren', '任', 'レン'],
  ['Iris', '艾瑞丝', 'アイリス'],
  ['Jules', '朱尔', 'ジュール'],
  ['Amal', '阿玛尔', 'アマル'],
  ['Leo', '里奥', 'レオ'],
  ['Yumi', '优美', 'ユミ'],
  ['Adam', '亚当', 'アダム'],
  ['Noah', '诺亚', 'ノア'],
  ['Maya', '玛雅', 'マヤ'],
  ['Jun', '俊', 'ジュン'],
  ['Eva', '伊娃', 'エヴァ'],
  ['Ben', '本', 'ベン'],
  ['Anya', '安雅', 'アーニャ'],
  ['Kai', '凯', 'カイ'],
  ['Rin', '凛', 'リン'],
  ['Sam', '山姆', 'サム'],
  ['Luca', '卢卡', 'ルカ'],
  ['Ava', '艾娃', 'エイヴァ'],
  ['Wei', '伟', 'ウェイ'],
  ['Emma', '艾玛', 'エマ'],
  ['Hugo', '雨果', 'ユーゴ'],
  ['Zara', '扎拉', 'ザラ'],
  ['Jin', '锦', 'ジン'],
  ['Mei', '梅', 'メイ'],
  ['Ray', '雷', 'レイ'],
  ['Alex', '亚历克斯', 'アレックス'],
  ['Ada', '艾达', 'エイダ'],
  ['Ken', '健', 'ケン'],
  ['Lia', '莉娅', 'リア'],
  ['Miles', '迈尔斯', 'マイルズ'],
  ['Sara', '萨拉', 'サラ'],
  ['Haru', '春', 'ハル'],
] as const
export const surnames = [
  ['Chen', '陈', '陳'],
  ['Tanaka', '田中', '田中'],
  ['Park', '朴', 'パク'],
  ['Wu', '吴', '呉'],
  ['Li', '李', '李'],
  ['Wang', '王', '王'],
  ['Ito', '伊藤', '伊藤'],
  ['Lin', '林', '林'],
  ['Kim', '金', 'キム'],
  ['Liu', '刘', '劉'],
  ['Mori', '森', '森'],
  ['Kato', '加藤', '加藤'],
  ['Khan', '汗', 'カーン'],
  ['Gray', '格雷', 'グレイ'],
  ['Adams', '亚当斯', 'アダムス'],
  ['Clark', '克拉克', 'クラーク'],
  ['Levi', '列维', 'レヴィ'],
  ['Singh', '辛格', 'シン'],
  ['Hassan', '哈桑', 'ハッサン'],
  ['Patel', '帕特尔', 'パテル'],
  ['Silva', '席尔瓦', 'シルバ'],
  ['Wood', '伍德', 'ウッド'],
  ['Costa', '科斯塔', 'コスタ'],
  ['Hill', '希尔', 'ヒル'],
  ['Scott', '斯科特', 'スコット'],
  ['Ruiz', '鲁伊斯', 'ルイス'],
  ['Fox', '福克斯', 'フォックス'],
  ['Evans', '埃文斯', 'エバンス'],
  ['Diaz', '迪亚斯', 'ディアス'],
  ['Reed', '里德', 'リード'],
  ['Jones', '琼斯', 'ジョーンズ'],
] as const
const regions = [
  ['Shanghai', '上海', '上海'],
  ['Kyoto', '京都', '京都'],
  ['Melbourne', '墨尔本', 'メルボルン'],
  ['Chengdu', '成都', '成都'],
  ['Seoul', '首尔', 'ソウル'],
  ['Austin', '奥斯汀', 'オースティン'],
  ['Toronto', '多伦多', 'トロント'],
  ['Nanjing', '南京', '南京'],
  ['Tokyo', '东京', '東京'],
  ['Madrid', '马德里', 'マドリード'],
  ['Taipei', '台北', '台北'],
  ['Bengaluru', '班加罗尔', 'ベンガルール'],
] as const
export const personaWords = {
  student: ['College student', '大学生', '大学生'],
  developer: ['Developer', '独立开发者', '開発者'],
  manager: ['Product manager', '产品经理', 'プロダクトマネージャー'],
  designer: ['UI designer', '界面设计师', 'UI デザイナー'],
  operations: ['Operations lead', '运营主管', '運営責任者'],
  parent: ['Caregiver', '家庭照护者', '家族のケア担当'],
  freelancer: ['Freelancer', '自由职业者', 'フリーランス'],
  qa: ['QA engineer', '测试工程师', 'テスト担当'],
  buyer: ['Enterprise buyer', '企业采购', '企業の購買担当'],
  access: ['Accessibility advocate', '无障碍倡导者', 'アクセシビリティ推進者'],
  creator: ['Creator', '内容创作者', 'クリエイター'],
  teacher: ['Teacher', '教师', '教師'],
  minimal: ['Minimalist', '简约克制', 'ミニマル'],
  vivid: ['Expressive', '鲜明活力', '鮮やか'],
  dense: ['Information dense', '专业高密度', '情報重視'],
  cozy: ['Warm & cozy', '温暖舒适', '温かみ'],
  contrast: ['High contrast', '高对比度', '高コントラスト'],
  retro: ['Retro & playful', '复古趣味', 'レトロ'],
  ios: ['iOS mobile', 'iOS 手机', 'iOS スマートフォン'],
  android: ['Mid-range Android', '中端安卓手机', 'ミドルレンジ Android'],
  mac: ['MacBook Retina', 'MacBook 视网膜屏', 'MacBook Retina'],
  windows: ['Windows 1080p', 'Windows 1080p', 'Windows 1080p'],
  ipad: ['iPad', 'iPad', 'iPad'],
  fiber: ['Fiber', '光纤', '光回線'],
  '5g': ['5G', '5G', '5G'],
  '4g': ['4G', '4G', '4G'],
  subway: ['Subway 3G', '地铁 3G', '地下鉄 3G'],
  delayed: ['High latency', '高延迟', '高遅延'],
  openness: ['Openness', '开放性', '開放性'],
  conscientiousness: ['Conscientiousness', '尽责性', '誠実性'],
  extraversion: ['Extraversion', '外向性', '外向性'],
  agreeableness: ['Agreeableness', '宜人性', '協調性'],
  neuroticism: ['Neuroticism', '情绪敏感度', '情緒反応性'],
} as const
export type PersonaWord = keyof typeof personaWords
export function describe(key: PersonaWord, locale: Locale) {
  return local(personaWords[key], locale)
}
export function displayName(p: CitizenPersona, locale: Locale) {
  const first = local(names[p.nameIndex]!, locale),
    last = local(surnames[p.surnameIndex]!, locale)
  if (locale === 'en-US') return p.name
  if (p.surnameIndex < 12) return last + (first.length > 1 ? ' · ' : '') + first
  return first + (locale === 'ja-JP' ? '・' : '·') + last
}
export function regionName(p: CitizenPersona, locale: Locale) {
  return local(regions[p.region]!, locale)
}
const past = [
  [
    'I used to edit a neighborhood paper.',
    '我曾编辑过社区报纸。',
    '以前、地域新聞の編集をしていました。',
  ],
  [
    'I set up a book exchange in my building.',
    '我在楼里办了图书交换角。',
    '住んでいる建物に本の交換棚を作りました。',
  ],
  [
    'I taught my grandparents to make video calls.',
    '我教会了爷爷奶奶打视频电话。',
    '祖父母にビデオ通話を教えました。',
  ],
  [
    'I once lost a month of notes in a sync error.',
    '一次同步故障让我丢了整月的笔记。',
    '同期エラーで1か月分のメモを失いました。',
  ],
  [
    'I ran registration at a local marathon.',
    '我负责过城市马拉松报名。',
    '地元のマラソン大会で受付を担当しました。',
  ],
  [
    'I organized a photo archive for a museum.',
    '我参与整理过博物馆的照片档案。',
    '博物館の写真資料を整理したことがあります。',
  ],
  [
    'I built my first site for a music club.',
    '我为音乐社做了自己的第一个网站。',
    '初めて作ったサイトは音楽サークル用でした。',
  ],
  [
    'I grew up sharing one family computer.',
    '小时候我们全家共用一台电脑。',
    '家族でパソコンを1台共有して育ちました。',
  ],
  [
    'I once sold prints at a weekend market.',
    '我曾在周末集市卖版画。',
    '週末の市場で版画を売っていました。',
  ],
  ['I helped translate a transit guide.', '我帮忙翻译过公交指南。', '交通ガイドの翻訳を手伝いました。'],
] as const
const when = [
  ['Between meetings', '开会间隙', '会議の合間に'],
  ['On the train', '在通勤列车上', '通勤電車で'],
  ['During lunch', '午休时', '昼休みに'],
  ['Before bed', '睡前', '寝る前に'],
  ['At a café', '在咖啡馆', 'カフェで'],
  ['In the library', '在图书馆', '図書館で'],
  ['Before breakfast', '早餐前', '朝食前に'],
  ['While waiting for a bus', '等车时', 'バスの待ち時間に'],
  ['After a run', '跑步后', '走った後に'],
  ['On weekends', '周末', '週末に'],
] as const
const task = [
  ['compare travel deals', '比较旅行报价', '旅行の料金を比較します。'],
  ['review my notes', '整理笔记', 'メモを見直します。'],
  ['plan the week', '规划一周的安排', '1週間の予定を立てます。'],
  ['check project updates', '查看项目进展', '進捗を確認します。'],
  ['read long essays', '阅读长文', '長い記事を読みます。'],
  ['study a language', '学外语', '語学の勉強をします。'],
  ['post in a small forum', '在小论坛发帖', '小さな掲示板に投稿します。'],
  ['track expenses', '记账', '支出を管理します。'],
  ['organize photos', '整理照片', '写真を整理します。'],
  ['follow design blogs', '浏览设计博客', 'デザインブログを読みます。'],
] as const
const habit = [
  ['I look for keyboard shortcuts first.', '我会先找快捷键。', 'まずショートカットを探します。'],
  [
    'I bookmark good examples to share later.',
    '我会收藏好例子，稍后分享。',
    '良い例は共有用に保存します。',
  ],
  [
    'I like generous spacing around buttons.',
    '我喜欢按钮间留足空隙。',
    'ボタンの間に余白が欲しいです。',
  ],
  [
    'I often switch apps halfway through.',
    '我常常用到一半就切换应用。',
    '途中で別のアプリによく切り替えます。',
  ],
  ['I keep the sound off.', '我习惯保持静音。', '普段は消音にしています。'],
  [
    'I start with the shortest path to a result.',
    '我习惯走最短的操作路径。',
    '結果までの最短の手順を探します。',
  ],
  [
    'I check the fine print before committing.',
    '确认前我一定会看细则。',
    '確定前に細かい条件を読みます。',
  ],
  [
    'I often come back to unfinished drafts.',
    '我经常回来继续写草稿。',
    '途中の下書きを後で開くことがよくあります。',
  ],
  [
    'I prefer examples to long instructions.',
    '比起长说明，我更喜欢看示例。',
    '長い説明より例があると助かります。',
  ],
  ['I work with several tabs open.', '我会同时开着好几个标签页。', '複数のタブを使い分けます。'],
] as const
const quirks = [
  [
    'I judge type spacing on my aging Android.',
    '我偏要在旧安卓机上检查字间距。',
    '古いAndroidで文字間隔まで確認します。',
  ],
  [
    'Three seconds of subway buffering is my limit.',
    '地铁里加载超过三秒我就会放弃。',
    '地下鉄での読み込みは3秒が限界です。',
  ],
  [
    'I enlarge every page to check small text.',
    '我每页都会放大看小字。',
    '小さな文字は毎ページ拡大します。',
  ],
  [
    'I always check what happens if I undo a change.',
    '我每次都会确认操作能否撤销。',
    '操作を取り消せるか必ず試します。',
  ],
  ['Moving banners make me dizzy.', '滚动横幅会让我头晕。', '動くバナーを見ると目が回ります。'],
  [
    'I switch languages in the middle of tasks.',
    '我喜欢在任务中途换语言。',
    '作業中に表示言語を切り替えます。',
  ],
] as const
export function biography(p: CitizenPersona, locale: Locale) {
  const s = p.story
  const a = local(past[s % 10]!, locale),
    b = local(when[Math.floor(s / 10) % 10]!, locale),
    c = local(task[Math.floor(s / 100) % 10]!, locale),
    d = local(habit[Math.floor(s / 1000) % 10]!, locale),
    e = p.outlier ? local(quirks[s % 6]!, locale) : ''
  if (locale === 'ja-JP') return a + b + c + d + e
  if (locale === 'zh-CN') return a + b + '，我常' + c + '。' + d + e
  return [a, b + ', I ' + c + '.', d, e].filter(Boolean).join(' ')
}
