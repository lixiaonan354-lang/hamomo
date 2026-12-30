import { useMemo, useState } from 'react'
import { ChartNoAxesColumn, ChartPie, Palette, Radar as RadarIcon } from 'lucide-react'
import {
  aesthetics,
  alignTest,
  axes,
  describe,
  devices,
  networks,
  roles,
  funnelStages,
  type Experience,
  type GrayTestConfig,
  type PersonaWord,
} from '@hamomo/shared'
import { Select } from '../../design/fields'
import { GlassSurface } from '../../design/primitives'
import { Radar } from '../../design/Radar'
import { useCopy } from '../../i18n'

const groupOptions = ['all', ...networks, ...devices, ...aesthetics, ...roles] as const
const charts = ['age', 'roles', 'devices', 'networks', 'aesthetics', 'patience'] as const
const names = {
  age: 'age',
  roles: 'role',
  devices: 'device',
  networks: 'network',
  aesthetics: 'style',
  patience: 'patientRange',
} as const

function Bar({ ratio }: { ratio: number }) {
  return (
    <div className="data-bar">
      <div style={{ transform: 'scaleX(' + ratio + ')' }}>
        <i />
      </div>
    </div>
  )
}
function Portrait({ config }: { config: GrayTestConfig }) {
  const { t, locale } = useCopy()
  const data = useMemo(() => alignTest(config).breakdown, [config])
  const [dimension, setDimension] = useState<(typeof charts)[number]>('age')
  const entries = Object.entries(data[dimension]).sort(([a, m], [b, n]) =>
    dimension === 'age' || dimension === 'patience' ? parseInt(a) - parseInt(b) : n - m,
  )
  return (
    <GlassSurface className="panel insight">
      <div className="row spread flex-wrap">
        <h2 className="row">
          <ChartPie size={19} />
          {t('testedPortrait')}
        </h2>
        <b className="pill">{data.total.toLocaleString(locale)}</b>
      </div>
      <Select
        label={t('filter')}
        values={charts}
        value={dimension}
        onChange={setDimension}
        format={(v) => t(names[v])}
      />
      <div className="data-list" key={dimension}>
        {entries.map(([key, n]) => (
          <div key={key}>
            <div className="row spread">
              <span>
                {dimension === 'age' || dimension === 'patience'
                  ? key
                  : describe(key as PersonaWord, locale)}
              </span>
              <span>
                <small>{n.toLocaleString(locale)}</small> <b>{((n * 100) / data.total).toFixed(1)}%</b>
              </span>
            </div>
            <Bar ratio={n / data.total} />
          </div>
        ))}
      </div>
    </GlassSurface>
  )
}

export function Insights({
  experience: e,
  config,
}: {
  experience: Experience
  config: GrayTestConfig
}) {
  const { t, locale } = useCopy()
  const [segment, setSegment] = useState<(typeof groupOptions)[number]>('all')
  const group = e.segments[segment] ?? e.overall
  const format = (v: typeof segment) => (v === 'all' ? t('allTested') : describe(v, locale))
  return (
    <aside className="stack analytics">
      <GlassSurface className="panel insight radar-panel">
        <div className="row spread flex-wrap">
          <h2 className="row">
            <RadarIcon size={20} />
            {t('expRadar')}
          </h2>
          <span className="pill">
            {t('modeledNps')}{' '}
            <b>
              {group.nps > 0 ? '+' : ''}
              {group.nps}
            </b>
          </span>
        </div>
        <Select
          label={t('segment')}
          values={groupOptions.filter((k) => k === 'all' || e.segments[k])}
          value={segment}
          onChange={setSegment}
          format={(v) =>
            t('metricValues', {
              name: format(v),
              n: (e.segments[v] ?? e.overall).count.toLocaleString(locale),
            })
          }
        />
        <Radar labels={axes.map((axis) => t(axis))} values={axes.map((axis) => group.scores[axis])} />
      </GlassSurface>
      <GlassSurface className="panel insight">
        <h2 className="row">
          <ChartNoAxesColumn size={19} />
          {t('funnel')}
        </h2>
        <div className="data-list">
          {funnelStages.map((stage) => (
            <div className="funnel-stage" key={stage}>
              <div className="row spread">
                <span>{t(stage)}</span>
                <span>
                  <small>{e.funnel[stage].toLocaleString(locale)}</small>{' '}
                  <b>{Math.round((e.funnel[stage] * 100) / e.funnel.landing)}%</b>
                </span>
              </div>
              <Bar ratio={e.funnel[stage] / e.funnel.landing} />
            </div>
          ))}
        </div>
        <div className="row spread weak-drop">
          <span>{t('weakDrop')}</span>
          <strong>{e.weakDrop}%</strong>
        </div>
      </GlassSurface>
      <GlassSurface className="panel insight">
        <h2 className="row">
          <Palette size={19} />
          {t('styleVotes')}
        </h2>
        <div className="row consensus-key">
          {(['favorable', 'neutral', 'unfavorable'] as const).map((v) => (
            <span key={v} className="row">
              <i className={v} />
              {t(v)}
            </span>
          ))}
        </div>
        <div className="data-list">
          {aesthetics.map((k) => {
            const category = e.segments[k]
            if (!category) return null
            const { favorable, unfavorable } = category
            return (
              <div key={k}>
                <div className="row spread">
                  <span>{describe(k, locale)}</span>
                  <span className="consensus-ratio">
                    <b>{favorable}%</b> · <b>{unfavorable}%</b>
                  </span>
                </div>
                <div
                  role="img"
                  className="consensus-track neutral"
                  aria-label={
                    t('favorable') +
                    ' ' +
                    favorable +
                    '%, ' +
                    t('unfavorable') +
                    ' ' +
                    unfavorable +
                    '%'
                  }
                >
                  <i className="favorable" style={{ width: favorable + '%' }} />
                  <i className="unfavorable" style={{ width: unfavorable + '%' }} />
                </div>
              </div>
            )
          })}
        </div>
      </GlassSurface>
      <Portrait config={config} />
    </aside>
  )
}
