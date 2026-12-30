import { useState } from 'react'
import { apiBase } from '../../api'
import { useCopy } from '../../i18n'

export function isArtifact(source: string) {
  return /^\/api\/missions\/[a-f0-9-]+\/artifacts\/[a-f0-9-]+$/.test(source)
}

export function Screenshot({ source }: { source: string }) {
  const { t } = useCopy()
  const [missing, setMissing] = useState<string>()
  if (!isArtifact(source) || missing === source) return <small>{t('noScreen')}</small>
  return (
    <img
      src={apiBase + source.slice(4)}
      alt={t('screens')}
      loading="lazy"
      onError={() => setMissing(source)}
    />
  )
}
