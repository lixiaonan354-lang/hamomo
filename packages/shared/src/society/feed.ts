import {
  aesthetics,
  networks,
  type BugFinding,
  type CitizenPersona,
  type LocaleText,
  type ReportSnapshot,
  type SocietyPost,
  type Aesthetic,
} from '../domain'
import { describe } from '../personas/language'
import { scorePerson, signals, type Signals } from './scores'

type Sentiment = SocietyPost['sentiment']
function say(en: string, zh: string, ja: string): LocaleText {
  return { 'en-US': en, 'zh-CN': zh, 'ja-JP': ja }
}

const taste: Record<Aesthetic, [LocaleText, LocaleText]> = {
  minimal: [
    say(
      'I like a quiet screen. Give the primary action enough room to stand on its own.',
      '我喜欢安静的界面。主按钮旁留一点空白，我一眼就能看到它。',
      'すっきりした画面が好きです。主ボタンの周りは余白があると見つけやすいです。',
    ),
    say(
      'Agreed on the first screen. Once I know my way around, I want shortcuts too.',
      '首屏我同意。等我熟悉以后，还是希望有快捷操作。',
      '最初の画面は賛成です。慣れたらショートカットも欲しいです。',
    ),
  ],
  vivid: [
    say(
      'A little color when a step is complete would tell me exactly where I am.',
      '每完成一步就亮起一点颜色，我能随时知道自己走到了哪。',
      '手順が終わるたびに色が変わると、今いる場所がすぐ分かります。',
    ),
    say(
      'Color helps me too. A small checkmark would make that state easier to read outside.',
      '颜色对我也有用。再加个对勾，户外看屏幕也能分辨。',
      '色に加えてチェック印があれば、屋外でも見分けやすそうです。',
    ),
  ],
  dense: [
    say(
      'When I work with lots of data, I want more visible at once. A compact view would save me scrolling.',
      '我经常同时处理很多信息，希望有紧凑视图，少来回滚动。',
      '大量の情報を扱うので、一度に見渡せるコンパクト表示があると助かります。',
    ),
    say(
      'A compact option sounds useful, as long as the default still leaves room for touch.',
      '可以有紧凑模式，但默认状态还是得给手指留够空间。',
      '選べるなら便利ですね。初期設定では指で押せる余白も欲しいです。',
    ),
  ],
  cozy: [
    say(
      'I read slowly. Warm colors and a little extra line spacing would keep me here longer.',
      '我阅读比较慢。暖一点的颜色、宽一点的行距，会让我愿意多看一会儿。',
      'ゆっくり読むので、暖かい色と広めの行間だと長く読めます。',
    ),
    say(
      'Same here. I would keep status messages short so they do not push the content around.',
      '我也是。状态提示可以更短，别让内容跟着跳动。',
      '同感です。状態表示は短くして、本文の位置が動かないようにしたいです。',
    ),
  ],
  contrast: [
    say(
      'I use enlarged text. Labels and focus rings matter more to me than a little extra screen space.',
      '我习惯放大文字。比起多挤出一点空间，我更在意标签和焦点边框。',
      '文字を拡大して使います。表示量よりラベルやフォーカス枠が大切です。',
    ),
    say(
      'That would also help when I use just the keyboard. I need to see what Enter will do.',
      '只用键盘时也很重要。我得知道按回车会触发什么。',
      'キーボードだけで使う時もそうですね。Enter で何が起きるか分かると安心です。',
    ),
  ],
  retro: [
    say(
      'A small celebratory detail at the end would make this feel more personal. Keep it quick.',
      '完成后要是有个短短的庆祝细节，体验会更有温度。',
      '完了時に小さな演出があると親しみが湧きます。短いとうれしいです。',
    ),
    say(
      'I would enjoy that once. On my tenth visit I want a way to skip it.',
      '第一次我会喜欢。到第十次再来时，我希望可以跳过。',
      '最初は楽しそうです。10回目にはスキップできるといいですね。',
    ),
  ],
}

export function findingMessage(b: BugFinding, p: CitizenPersona) {
  const code = b.status ? 'HTTP ' + b.status : 'HTTP'
  const tag = b.selector ?? 'CSS'
  const bad: Record<BugFinding['kind'], LocaleText> = {
    http: say(
      'That ' +
        code +
        ' failure leaves me guessing whether I need to start again. Please keep my progress.',
      '遇到 ' + code + ' 失败时，我不知道要不要重头再来。请保留我的进度。',
      code + ' エラーで最初からやり直すのか迷います。進み具合は残してほしいです。',
    ),
    overflow: say(
      'On ' +
        describe(p.device, 'en-US') +
        ', ' +
        tag +
        ' runs past the edge. I have to drag sideways just to read.',
      '用' + describe(p.device, 'zh-CN') + '时，' + tag + ' 超出了屏幕。读内容还要横向拖动。',
      describe(p.device, 'ja-JP') +
        ' で ' +
        tag +
        ' が画面からはみ出します。読むために横スクロールが必要です。',
    ),
    javascript: say(
      'A script threw an exception. Can I safely try that step again without doing it twice?',
      '脚本报错了。再试一次会不会把刚才的操作重复一遍？',
      'スクリプトで例外が出ました。もう一度操作すると二重になりませんか？',
    ),
    console: say(
      'I saw a console error even though the page opened. I would check it before the next release.',
      '页面打开了，控制台却有错误。我会在下次发布前看一下。',
      '画面は開きましたがコンソールにエラーがありました。次の公開前に確認したいです。',
    ),
    image: say(
      'One image did not load. A short description in its place would help me continue.',
      '有张图片没出来。如果能显示一行说明，我就能继续看了。',
      '画像が読み込めませんでした。代わりに説明があれば先へ進めます。',
    ),
    accessibility: say(
      'A control or image is missing its accessible name. A reader should tell me what it is for.',
      '有些控件或图片缺少无障碍名称，读屏时我需要知道它们是做什么的。',
      '操作項目や画像に名前がありません。読み上げで目的が分かると助かります。',
    ),
    contrast: say(
      'Some text blends into its background. I would struggle in daylight.',
      '有些字快和背景融为一体了，白天在户外应该很难看清。',
      '文字と背景の区別がつきにくく、日中の屋外では読みづらそうです。',
    ),
    latency: say(
      'I need an immediate response when I tap, even if the data takes another moment.',
      '即使数据要等，点下去的那一刻也该有反馈。',
      'データを待つ間にもタップの反応が欲しいです。',
    ),
    friction: say(
      'I would rather finish this in one pass. Could related choices sit together?',
      '我想一次完成这件事，相关选项能不能放在一起？',
      '一度で終えたいです。関連する選択肢をまとめられませんか？',
    ),
  }
  return bad[b.kind]
}
function timing(p: CitizenPersona, g: Signals, i: number) {
  const ms = g.latency || g.pageMs,
    tag = g.latency ? 'P95' : 'Load'
  const en = describe(p.networkTier, 'en-US'),
    zh = describe(p.networkTier, 'zh-CN'),
    ja = describe(p.networkTier, 'ja-JP')
  const limit = p.patienceSeconds
  if (!ms || g.staticOnly)
    return say(
      'I often use ' + en + '. If this view goes online, I would keep a light version available.',
      '我常用' + zh + '。如果这个页面上线，希望有个轻量版本。',
      ja + ' をよく使います。公開時は軽量な表示も選びたいです。',
    )
  const slow = ms > 2500 || ms > limit * 700
  if (slow && i === 2)
    return say(
      'On ' +
        en +
        ' the ' +
        ms +
        ' ms ' +
        tag +
        ' is enough for me to close the tab on my commute. Let the first section load on its own.',
      '通勤用' + zh + '，' + ms + ' 毫秒的 ' + tag + ' 已经够我关掉标签页了。能不能先单独加载首屏？',
      '通勤中の ' +
        ja +
        ' で ' +
        tag +
        ' が ' +
        ms +
        ' ms だとタブを閉じたくなります。最初の部分だけでも先に見たいです。',
    )
  if (!slow && i === 0)
    return say(
      'At ' +
        ms +
        ' ms ' +
        tag +
        ', I can go straight to the next step. Even on ' +
        en +
        ' I rarely get that feeling.',
      '这次 ' + tag + ' 只有 ' + ms + ' 毫秒，直接就能进行下一步。即使用' + zh + '也很少这么利落。',
      tag + ' が ' + ms + ' ms だと、すぐ先に進めます。' + ja + ' でもここまで軽快なのは珍しいです。',
    )
  const notes = [
    say(
      'I use ' +
        en +
        '. With ' +
        tag +
        ' at ' +
        ms +
        ' ms I would show progress before people tap twice.',
      '我用' + zh + '。' + tag + ' 达到 ' + ms + ' 毫秒，最好尽快显示进度，免得大家重复点击。',
      ja + ' を使います。' + tag + ' が ' + ms + ' ms なので、連打する前に進捗を表示してほしいです。',
    ),
    say(
      'I have about ' +
        limit +
        ' seconds before I switch to something else. ' +
        ms +
        ' ms ' +
        tag +
        (slow ? ' leaves little room for retries.' : ' fits my routine.'),
      '我通常愿意等 ' +
        limit +
        ' 秒。' +
        tag +
        ' 是 ' +
        ms +
        ' 毫秒，' +
        (slow ? '再重试几次就很难说了。' : '这样的节奏我能接受。'),
      '私が待てるのは ' +
        limit +
        ' 秒ほどです。' +
        tag +
        ' は ' +
        ms +
        ' ms。' +
        (slow ? '再試行が続くと困ります。' : 'これなら待てます。'),
    ),
    say(
      'On my commute I use ' +
        en +
        '. At ' +
        ms +
        ' ms ' +
        tag +
        ', can the first section load independently?',
      '通勤时我用' + zh + '。' + tag + ' 到了 ' + ms + ' 毫秒，第一屏能单独先加载吗？',
      '通勤時は ' + ja + ' です。' + tag + ' が ' + ms + ' ms なら、最初の部分だけ先に表示できますか？',
    ),
    say(
      'That ' +
        ms +
        ' ms ' +
        tag +
        ' is worth checking on ' +
        en +
        '. I would keep a local draft until the server replies.',
      '建议在' + zh + '下再看看 ' + ms + ' 毫秒的 ' + tag + '。收到响应前，我想先把草稿留在本地。',
      ms +
        ' ms の ' +
        tag +
        ' を ' +
        ja +
        ' でも確かめたいです。返事を待つ間は下書きを端末に残したいです。',
    ),
    say(
      'My connection is ' +
        en +
        '. A ' +
        ms +
        ' ms ' +
        tag +
        (slow
          ? ' would make me hesitate before opening another view.'
          : ' would let me move through the screens smoothly.'),
      '我用' +
        zh +
        '。' +
        ms +
        ' 毫秒的 ' +
        tag +
        (slow ? ' 会让我犹豫要不要再打开下一页。' : ' 让我有信心继续浏览。'),
      '回線は ' +
        ja +
        ' です。' +
        tag +
        ' が ' +
        ms +
        ' ms だと、' +
        (slow ? '次の画面を開くのをためらいます。' : '次の画面にも進みやすいです。'),
    ),
  ]
  return notes[i % notes.length]!
}

export function community(s: ReportSnapshot, cohort: CitizenPersona[]) {
  const g = signals(s)
  const posts: SocietyPost[] = []
  const seen = new Set<string>()
  const byId = new Map(cohort.map((p) => [p.id, p]))
  let cursor = 0
  function select(match: (p: CitizenPersona) => boolean) {
    const start = (++cursor * 347) % cohort.length
    for (let i = 0; i < cohort.length; i++) {
      const p = cohort[(start + i) % cohort.length]!
      if (!seen.has(p.id) && match(p)) return p
    }
    return cohort.find((p) => !seen.has(p.id)) ?? cohort[0]!
  }
  function add(
    p: CitizenPersona,
    message: LocaleText,
    sentiment?: Sentiment,
    parentId?: string,
    bugId?: string,
  ) {
    const id = 'post-' + (posts.length + 1)
    const scores = scorePerson(p, g)
    const mood =
      sentiment ??
      (scores.retention < 61 || scores.smoothness < 49
        ? 'frustrated'
        : scores.retention >= 78
          ? 'delighted'
          : 'constructive')
    seen.add(p.id)
    posts.push({
      id,
      citizenId: p.id,
      sentiment: mood,
      message,
      parentId,
      bugId,
      agrees: Math.min(
        cohort.length - 1,
        Math.round(3 + (p.big5.extraversion + Math.abs(scores.retention - 70)) * 0.63),
      ),
    })
    return id
  }
  for (const b of s.bugs.slice(0, 22)) {
    const p = byId.get(b.citizenId) ?? select((p) => p.outlier)
    const id = add(p, findingMessage(b, p), 'alert', undefined, b.id)
    if (posts.length < 9 && seen.size < cohort.length) {
      const peer = select((p) => p.techLiteracy > 7 && p.id !== b.citizenId)
      const answer =
        b.kind === 'overflow'
          ? say(
              'I would test at 390 px with larger text before changing the entire layout.',
              '我会先在 390 像素宽度下放大文字复测，再决定改多少布局。',
              'まず幅390 pxで文字を大きくして、レイアウトを再確認したいです。',
            )
          : b.kind === 'http'
            ? say(
                'A retry button would help. I would also keep a reference for the failed request.',
                '可以加一个重试按钮，同时记下失败请求的编号。',
                '再試行のボタンと、失敗したリクエストの番号があると助かります。',
              )
            : b.kind === 'javascript'
              ? say(
                  'I would keep the last good view on screen while that component recovers.',
                  '这个组件恢复之前，最好先保留上一次正常的画面。',
                  'その部品が復帰するまで前の表示を残してほしいです。',
                )
              : say(
                  'I want to check that on ' + describe(peer.device, 'en-US') + ' as well.',
                  '我还想在' + describe(peer.device, 'zh-CN') + '上再确认一下。',
                  describe(peer.device, 'ja-JP') + ' でも確かめたいです。',
                )
      add(peer, answer, 'constructive', id, b.id)
    }
  }
  for (let i = 0; i < networks.length; i++) {
    if (seen.size >= cohort.length) return posts
    const p = select((person) => person.networkTier === networks[i] && (i !== 3 || person.outlier))
    const slow = g.slowMs > 2500 || g.slowMs > p.patienceSeconds * 700
    add(p, timing(p, g, i), slow && !g.staticOnly && (i === 2 || i === 4) ? 'frustrated' : undefined)
  }
  if (seen.size >= cohort.length) return posts
  const rate = Number((100 * g.error).toFixed(1))
  if (g.error > 0)
    add(
      select((p) => p.role === 'qa'),
      say(
        'The worst interval had ' +
          rate +
          '% failed requests. I would check how many people recover after the first failure.',
        '最差的采样区间有 ' + rate + '% 请求失败。我更想知道第一次失败后，有多少人还能继续。',
        '最も悪い区間で ' +
          rate +
          '% のリクエストが失敗しました。失敗後に復帰できた人数も確認したいです。',
      ),
      rate > 5 ? 'frustrated' : 'constructive',
    )
  for (const key of aesthetics) {
    const p = select((person) => person.aestheticPreference === key)
    if (p.aestheticPreference !== key || seen.has(p.id)) continue
    const [message, reply] = taste[key]
    const favorable = scorePerson(p, g).aesthetics >= 78
    const id = add(
      p,
      message,
      favorable ? 'delighted' : g.contrast && key === 'contrast' ? 'frustrated' : 'constructive',
    )
    if (seen.size >= cohort.length) return posts
    add(
      select((person) => person.aestheticPreference !== key),
      reply,
      'constructive',
      id,
    )
  }
  const concerns = [
    say(
      'I keep several tabs open. If I come back tomorrow, I need a clear way to resume.',
      '我经常同时开很多标签页。明天再回来，希望能一眼找到上次停下的地方。',
      '複数のタブを使っています。明日戻った時に続きから始められると助かります。',
    ),
    say(
      'When I help family members, a plain-language explanation is the first thing I look for.',
      '我常帮家里人操作，最先找的是一句通俗的解释。',
      '家族の操作を手伝うとき、まず平易な説明を探します。',
    ),
    say(
      'I disable motion on my phone. I would like every status change to remain legible without animation.',
      '我关掉了手机动效。即使没有动画，也希望能看懂每次状态变化。',
      'スマホの動きを減らしています。アニメーションがなくても状態が分かるといいです。',
    ),
    say(
      'I tend to double-check everything. A summary before the last step keeps me from going back.',
      '我喜欢反复核对。最后一步前有份摘要，就不用一直返回上一页了。',
      '確認を何度もします。最後の手順で要約が見えれば、戻る必要がありません。',
    ),
    say(
      'I usually have one hand free on the train. I would keep the next step within thumb reach.',
      '在车上我通常只能腾出一只手，希望下一步按钮在拇指能碰到的地方。',
      '電車では片手しか使えないので、次のボタンは親指が届く位置が便利です。',
    ),
  ]
  const writers = [
    select((p) => p.role === 'manager'),
    select((p) => p.role === 'parent'),
    select((p) => p.motionTolerance === 1),
    select((p) => p.outlier && p.bugSensitivity >= 9),
    select((p) => p.device === 'android'),
  ]
  concerns.forEach((message, i) => {
    const person = writers[i]!
    if (!seen.has(person.id)) add(person, message, 'constructive')
  })
  if (cohort.length - seen.size < 2) return posts
  if (s.config.scenario === 'campus') {
    const id = add(
      select((p) => p.role === 'student'),
      say(
        'I take notes between lectures. If a lesson disappears, I want my draft to stay on this phone.',
        '我在课间记笔记。即使课程加载失败，也希望草稿能留在这部手机里。',
        '授業の合間にメモを取っています。教材を開けなくても、下書きはスマホに残したいです。',
      ),
      'constructive',
    )
    add(
      select((p) => p.role === 'teacher'),
      say(
        'Yes, and a visible saved time matters when I review assignments with a group.',
        '同感。带着小组批改作业时，我还想随时看到上次保存的时间。',
        '同感です。グループで課題を確認するときは最終保存時刻も見たいです。',
      ),
      'constructive',
      id,
    )
  } else if (s.config.scenario === 'checkout') {
    const id = add(
      select((p) => p.role === 'buyer'),
      say(
        'After a payment error I look at my bank first. Please show the order status before asking me to pay again.',
        '付款出错后，我第一反应是去查银行卡。再次要求付款前，请先告诉我订单状态。',
        '決済エラーの後はまず口座を確認します。再決済の前に注文状況を表示してほしいです。',
      ),
      'frustrated',
    )
    add(
      select((p) => p.role === 'developer'),
      say(
        'A stable order number would let support find the original payment attempt.',
        '订单号保持不变，客服就可以找回第一次付款记录。',
        '同じ注文番号なら、サポート側で最初の決済記録を確認できます。',
      ),
      'constructive',
      id,
    )
  }
  return posts
}
