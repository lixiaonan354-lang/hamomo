import type { ExplorerStep } from '@hamomo/shared'
import {
  ArrowRight,
  BookOpen,
  ChartColumn,
  Check,
  ChevronRight,
  CreditCard,
  GraduationCap,
  ListChecks,
  MousePointer2,
  Package,
  Play,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react'
import { useCopy } from '../../i18n'
import './mock.css'

// Small, illustrative pages for synthetic runs. Never used in place of a real capture.
export function MockPage({ shop, action }: { shop: boolean; action: ExplorerStep['action'] }) {
  const { t } = useCopy()
  const Title = shop ? ShoppingBag : GraduationCap
  const items = shop ? [Package, Truck, CreditCard] : [BookOpen, Play, ListChecks]
  const title = t(shop ? 'checkout' : 'campus')
  const click = action === 'click'
  return (
    <div
      className={'mock-page ' + (shop ? 'store' : 'study')}
      role="img"
      aria-label={t('simulated') + ' · ' + title}
    >
      <div className="mock-nav" aria-hidden>
        <i />
        <i />
        <i />
        <span />
      </div>
      <div className="mock-app" aria-hidden>
        <div className="mock-rail">
          <Title size={12} />
          <i />
          <i />
          <i />
          <div />
        </div>
        <div className="mock-view">
          <b>{title}</b>
          {action === 'scroll' ? (
            <div className="mock-menu">
              {items.map((Item, i) => (
                <div key={i}>
                  <Item size={10} />
                  <span>
                    <i />
                    <i />
                  </span>
                  <ChevronRight size={8} />
                </div>
              ))}
            </div>
          ) : action === 'wait' ? (
            <div className="mock-insights">
              <div className="mock-stat">{shop ? <Check size={20} /> : <ChartColumn size={20} />}</div>
              <div className="mock-bars">
                {[35, 62, 53, 75, 44, 64, 83, 91].map((n, i) => (
                  <i key={i} style={{ height: n + '%' }} />
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className={'mock-banner ' + (action === 'inspect' ? 'alternate' : '')}>
                <aside>
                  <i />
                  <i />
                  <span>
                    <ArrowRight size={8} />
                  </span>
                </aside>
                <div className="mock-art" />
              </div>
              <div className="mock-shelf">
                {items.map((Item, i) => (
                  <div key={i}>
                    <Item size={9} />
                    <i />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        {click && (
          <div className="mock-overlay">
            <div className="mock-payment">
              {shop ? <CreditCard size={15} /> : <Sparkles size={15} />}
              <i />
              <i />
              <span>
                <Check size={9} />
              </span>
              <MousePointer2 className="mock-pointer" size={12} fill="white" />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
