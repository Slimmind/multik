import { useState } from 'react'
import { t } from '../../locales/i18n'
import { useJobActionsContext } from '../../context/JobActionsContext'

const FEEDBACK_DURATION = 1500

interface TranscriptionResultPanelProps {
  jobId: string
  text: string | undefined
}

export const TranscriptionResultPanel = ({ jobId, text }: TranscriptionResultPanelProps) => {
  const { onCorrect } = useJobActionsContext()
  const [isCopying, setIsCopying] = useState(false)
  const [aiState, setAiState] = useState<'' | 'processing' | 'success' | 'error'>('')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text || '')
      setIsCopying(true)
      setTimeout(() => setIsCopying(false), FEEDBACK_DURATION)
    } catch (e) {
      console.error('Copy failed', e)
    }
  }

  const handleAiCorrection = async () => {
    if (!text) return
    setAiState('processing')
    const success = await onCorrect(jobId, text)
    setAiState(success ? 'success' : 'error')
    setTimeout(() => setAiState(''), FEEDBACK_DURATION)
  }

  return (
    <div className='transcription-text-wrapper'>
      <div className='textarea-container'>
        <textarea
          name='transcription-result'
          className='transcription-result'
          readOnly
          value={text || ''}
          placeholder={text ? '' : t('app.job.loading_text')}
        />
        <div className='textarea-actions'>
          <button
            className={`textarea-btn ai-btn ${aiState}`}
            title={t('app.job.ai_tooltip')}
            onClick={handleAiCorrection}
            disabled={aiState === 'processing'}
          >
            <svg width='16' height='16' viewBox='0 0 24 24' fill='none'>
              <path
                d='M12 2L13.09 8.26L18 6L14.74 10.91L21 12L14.74 13.09L18 18L13.09 15.74L12 22L10.91 15.74L6 18L9.26 13.09L3 12L9.26 10.91L6 6L10.91 8.26L12 2Z'
                fill='currentColor'
              />
              <path
                d='M5 3L5.5 5L7 4.5L5.5 5.5L5 8L4.5 5.5L3 5.5L4.5 5L5 3Z'
                fill='currentColor'
              />
              <path
                d='M19 16L19.5 18L21 17.5L19.5 18.5L19 21L18.5 18.5L17 18.5L18.5 18L19 16Z'
                fill='currentColor'
              />
            </svg>
          </button>
          <button
            className={`textarea-btn copy-btn ${isCopying ? 'copied' : ''}`}
            title={t('app.job.copy_tooltip')}
            onClick={handleCopy}
          >
            <svg width='16' height='16' viewBox='0 0 24 24' fill='none'>
              <rect x='9' y='9' width='13' height='13' rx='2' stroke='currentColor' strokeWidth='2' />
              <path
                d='M5 15H4C2.89543 15 2 14.1046 2 13V4C2 2.89543 2.89543 2 4 2H13C14.1046 2 15 2.89543 15 4V5'
                stroke='currentColor'
                strokeWidth='2'
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
