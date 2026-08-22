import { Job } from '../types'
import { t } from '../locales/i18n'

export function getComplexStage(job: Job): { stage: string; text: string } | null {
  if (job.mode !== 'complex') return null

  if (job.status === 'processing') {
    if (!job.mp4Url) return { stage: 'mp4', text: t('app.status.converting_to_mp4') }
    if (job.mp4Url && !job.mp3Url) return { stage: 'mp3', text: t('app.status.extracting_audio') }
    if (job.mp3Url && !job.url) return { stage: 'transcription', text: t('app.status.transcribing_audio') }
  }

  if (job.status === 'completed') return { stage: 'done', text: t('app.status.completed') }

  return null
}

export function getStatusText(job: Job): string {
  if (job.status === 'uploading') return `${t('app.status.uploading')}... ${job.progress}%`
  if (job.status === 'queued') return t('app.status.queued')
  if (job.status === 'processing') {
    if (job.mode === 'transcription') return `${t('app.status.transcribing')} ${job.progress}%`
    if (job.mode === 'audio') return `${t('app.status.extracting')} ${job.progress}%`
    if (job.mode === 'complex') {
      const stage = getComplexStage(job)
      if (stage) return `${stage.text} ${job.progress}%`
      return `${t('app.status.complex_processing')} ${job.progress}%`
    }
    return `${t('app.status.converting')} ${job.progress}%`
  }
  if (job.status === 'completed') {
    let text = t('app.status.completed')
    if (job.compressionRatio) text += ` (${t('app.job.ratio')} ${job.compressionRatio}%)`
    return text
  }
  if (job.status === 'error') return `${t('app.status.error')}: ${job.error || t('app.status.unknown_error')}`
  return t('app.status.pending')
}
