import { useCallback } from 'react'
import { Job, JobMode, EncodingMode } from '../types'
import { t } from '../locales/i18n'
import { API } from '../constants/routes'

interface UseJobActionsProps {
  jobs: Job[];
  setJobs: React.Dispatch<React.SetStateAction<Job[]>>;
  updateJob: (id: string, updates: Partial<Job>) => void;
  clientId: string | null;
  cancelUpload: (id: string) => boolean;
  retryUpload: (job: Job) => void;
  setMode: (mode: JobMode) => void;
}

export const useJobActions = ({
  jobs,
  setJobs,
  updateJob,
  clientId,
  cancelUpload,
  retryUpload,
  setMode
}: UseJobActionsProps) => {

  const handleFilesSelected = useCallback((
    files: File[],
    mode: JobMode,
    encodingMode: EncodingMode,
    addToQueue: (jobs: Job[]) => void,
  ) => {
    const newJobs: Job[] = Array.from(files).map(file => ({
      id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
      file,
      filename: file.name,
      mode,
      encodingMode,
      status: 'pending',
      progress: 0,
      size: file.size,
    }))
    setJobs(prev => [...newJobs, ...prev])
    addToQueue(newJobs)
  }, [setJobs])

  const handleCancel = useCallback(async (id: string) => {
    if (cancelUpload(id)) {
      updateJob(id, { status: 'error', error: t('app.status.cancelled') })
      return
    }
    try {
      await fetch(API.CANCEL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: id }),
      })
      updateJob(id, { status: 'error', error: t('app.status.cancelled') })
    } catch (e) {
      console.error(e)
    }
  }, [cancelUpload, updateJob])

  const handleDelete = useCallback(async (id: string) => {
    setJobs(prev => prev.filter(j => j.id !== id))
    try {
      await fetch(API.DELETE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: id }),
      })
    } catch (e) {
      console.error(e)
    }
  }, [setJobs])

  const handleRetry = useCallback((id: string) => {
    const job = jobs.find(j => j.id === id)
    if (!job || !job.file) {
      console.warn('No file available for retry:', id)
      return
    }
    updateJob(id, { status: 'pending', error: null, progress: 0 })
    retryUpload(job)
  }, [jobs, updateJob, retryUpload])

  const handleTranscribe = useCallback(async (id: string, audioUrl: string) => {
    const sourceJob = jobs.find(j => j.id === id)
    const newId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`

    const newJob: Job = {
      id: newId,
      filename: sourceJob ? sourceJob.filename.replace(/\.[^/.]+$/, '.txt') : 'transcription.txt',
      mode: 'transcription',
      status: 'pending',
      progress: 0,
      sourceAudioUrl: audioUrl,
      thumbnail: null,
    }

    setJobs(prev => [newJob, ...prev])
    setMode('transcription')

    try {
      const res = await fetch(API.TRANSCRIBE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: newId, audioUrl, clientId }),
      })
      if (!res.ok) throw new Error('API Error')
    } catch (e) {
      updateJob(newId, { status: 'error', error: t('app.errors.api_fail') })
    }
  }, [jobs, setJobs, updateJob, clientId, setMode])

  const handleCorrect = useCallback(async (
    id: string,
    text: string,
  ): Promise<{ success: boolean; text?: string }> => {
    try {
      const res = await fetch(API.CORRECT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (!res.ok) return { success: false }
      const data = await res.json() as { correctedText: string }
      updateJob(id, { transcriptionText: data.correctedText })
      return { success: true, text: data.correctedText }
    } catch (e) {
      console.error('handleCorrect error:', e)
      return { success: false }
    }
  }, [updateJob])

  return {
    handleFilesSelected,
    handleCancel,
    handleDelete,
    handleRetry,
    handleTranscribe,
    handleCorrect,
  }
}
