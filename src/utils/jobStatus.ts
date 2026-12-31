import { Job } from '../types'
import { t } from '../locales/i18n'

export function getComplexStageText(job: Job): string {
  if (!job.mp4Url) return t('app.status.converting_to_mp4')
  if (!job.mp3Url) return t('app.status.extracting_audio')
  return t('app.status.transcribing_audio')
}

function getProcessingText(job: Job): string {
  switch (job.mode) {
    case 'transcription': return t('app.status.transcribing')
    case 'audio': return t('app.status.extracting')
    case 'complex': return getComplexStageText(job)
    default: return t('app.status.converting')
  }
}

export function getStatusText(job: Job): string {
  switch (job.status) {
    case 'uploading':
      return `${t('app.status.uploading')}... ${job.progress}%`
    case 'queued':
      return t('app.status.queued')
    case 'processing':
      return `${getProcessingText(job)} ${job.progress}%`
    case 'completed': {
      const ratio = job.compressionRatio ? ` (${t('app.job.ratio')} ${job.compressionRatio}%)` : ''
      return t('app.status.completed') + ratio
    }
    case 'error':
      return `${t('app.status.error')}: ${job.error || t('app.status.unknown_error')}`
    default:
      return t('app.status.pending')
  }
}
