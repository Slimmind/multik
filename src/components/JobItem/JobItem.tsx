import React, { useState } from 'react'
import { Job } from '../../types'
import { t } from '../../locales/i18n'
import { useJobActionsContext } from '../../context/JobActionsContext'
import { useJobTimer } from './useJobTimer'
import { TranscriptionResultPanel } from './TranscriptionResultPanel'
import { getStatusText, getComplexStage } from '../../utils/jobStatus'
import './job-item.styles.css'

interface JobItemProps {
  job: Job
}

const JobItemInner = ({ job }: JobItemProps) => {
  const { onCancel, onDelete, onRetry, onTranscribe, onCorrect } = useJobActionsContext()
  const [transcriptionChecked, setTranscriptionChecked] = useState(false)
  const [isCopying, setIsCopying] = useState(false)
  const [isAiProcessing, setIsAiProcessing] = useState(false)
  const [aiSuccess, setAiSuccess] = useState(false)
  const [aiError, setAiError] = useState(false)
  const displayDuration = useJobTimer(job)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(job.transcriptionText || '')
      setIsCopying(true)
      setTimeout(() => setIsCopying(false), 1500)
    } catch (e) {
      console.error('Copy failed', e)
    }
  }

  const handleAiCorrection = async () => {
    if (!job.transcriptionText || isAiProcessing) return
    setIsAiProcessing(true)
    const result = await onCorrect(job.id, job.transcriptionText)
    setIsAiProcessing(false)
    if (result.success) {
      setAiSuccess(true)
      setTimeout(() => setAiSuccess(false), 1500)
    } else {
      setAiError(true)
      setTimeout(() => setAiError(false), 1500)
    }
  }

  const complexStage = getComplexStage(job)
  const showTranscription =
    job.status === 'completed' &&
    (job.mode === 'transcription' || (job.mode === 'complex' && job.transcriptionText))

  return (
    <li id={job.id} className={`file-item ${job.status}`} data-mode={job.mode}>
      <div className='file-content'>
        <header className='file-content-header'>
          <div className='file-thumbnail'>
            <div
              className='thumbnail-placeholder'
              style={
                job.thumbnail
                  ? { backgroundImage: `url(${job.thumbnail})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  : {}
              }
            />
          </div>

          <div className='file-info'>
            <div className='file-header'>
              <span className='file-title'>
                {job.mode === 'audio' ? '🎵' : job.mode === 'transcription' ? '📝' : '🎬'}
                {job.filename}
              </span>

              {job.mode === 'complex' && job.status === 'processing' && complexStage && (
                <span className='complex-stage-badge'>{complexStage.text}</span>
              )}

              {(job.status === 'completed' || job.status === 'error') && (
                <button className='delete-btn' onClick={() => onDelete(job.id)} title={t('app.actions.delete')}>
                  <svg width='14' height='14' viewBox='0 0 14 14' fill='none'>
                    <path
                      d='M11 3.5L10.5 12C10.5 12.5 10 13 9.5 13H4.5C4 13 3.5 12.5 3.5 12L3 3.5M5.5 3.5V2C5.5 1.5 6 1 6.5 1H7.5C8 1 8.5 1.5 8.5 2V3.5M1.5 3.5H12.5M5.5 6V10.5M8.5 6V10.5'
                      stroke='currentColor'
                      strokeWidth='1.2'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    />
                  </svg>
                </button>
              )}

              <div className='status-container'>
                <span className={`file-status ${job.status}`}>
                  {getStatusText(job)}
                  {job.status === 'completed' && job.url && job.mode !== 'complex' && (
                    <a href={job.url} download className='download-link'>
                      {' '}{t('app.actions.download')}
                    </a>
                  )}
                </span>
              </div>
            </div>

            <div className='progress-container'>
              <div
                className={`progress-bar ${job.status}`}
                style={{ width: job.status === 'completed' ? '100%' : `${job.progress}%` }}
              />
            </div>

            <div className='actions'>
              {job.mode === 'complex' && (
                <div className='actions__complex-wrapper'>
                  {job.mp4Url && (
                    <a href={job.mp4Url} download className='download-link-stage'>
                      {t('app.actions.download_mp4')}
                    </a>
                  )}
                  {job.mp3Url && (
                    <a href={job.mp3Url} download className='download-link-stage'>
                      {t('app.actions.download_mp3')}
                    </a>
                  )}
                  {job.url && job.status === 'completed' && (
                    <a href={job.url} download className='download-link-stage'>
                      {t('app.actions.download_text')}
                    </a>
                  )}
                </div>
              )}

              {job.status === 'uploading' && (
                <button className='cancel-btn' onClick={() => onCancel(job.id)}>
                  {t('app.actions.cancel')}
                </button>
              )}
              {job.status === 'error' && (
                <button className='retry-btn' onClick={() => onRetry(job.id)}>
                  {t('app.actions.retry')}
                </button>
              )}

              {job.status === 'completed' && job.mode === 'audio' && job.url && (
                <div className='transcription-checkbox'>
                  <input
                    type='checkbox'
                    id={`transcribe-${job.id}`}
                    checked={transcriptionChecked}
                    onChange={(e) => {
                      setTranscriptionChecked(e.target.checked)
                      if (e.target.checked && job.url) onTranscribe(job.id, job.url)
                    }}
                  />
                  <label htmlFor={`transcribe-${job.id}`}>{t('app.actions.transcribe')}</label>
                </div>
              )}

              {(job.status === 'completed' || job.status === 'processing') && (
                <span
                  className='duration-badge'
                  style={{ marginLeft: 'auto', alignSelf: 'center', fontFamily: 'monospace' }}
                >
                  ⏱ {displayDuration}
                </span>
              )}
            </div>
          </div>
        </header>

        {showTranscription && (
          <TranscriptionResultPanel
            text={job.transcriptionText}
            onCopy={handleCopy}
            isCopying={isCopying}
            isAiProcessing={isAiProcessing}
            aiSuccess={aiSuccess}
            aiError={aiError}
            onAiCorrect={handleAiCorrection}
          />
        )}
      </div>
    </li>
  )
}

export const JobItem = React.memo(JobItemInner, (prev, next) =>
  prev.job.status === next.job.status &&
  prev.job.progress === next.job.progress &&
  prev.job.transcriptionText === next.job.transcriptionText &&
  prev.job.thumbnail === next.job.thumbnail &&
  prev.job.url === next.job.url &&
  prev.job.mp4Url === next.job.mp4Url &&
  prev.job.mp3Url === next.job.mp3Url
)

export default JobItem
