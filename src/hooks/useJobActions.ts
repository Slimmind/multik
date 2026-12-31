import { useCallback } from 'react'
import { Job, JobMode, EncodingMode } from '../types'
import { t } from '../locales/i18n'
import { API } from '../constants/routes'
import { createId } from '../utils/id'

interface UseJobActionsProps {
  jobs: Job[]
  addJobs: (jobs: Job[]) => void
  updateJob: (id: string, updates: Partial<Job>) => void
  removeJob: (id: string) => void
  enqueueUploads: (jobs: Job[]) => void
  cancelUpload: (id: string) => boolean
}

async function postJson(url: string, body: Record<string, unknown>): Promise<Response> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${url} responded with ${res.status}`)
  return res
}

export const useJobActions = ({
  jobs,
  addJobs,
  updateJob,
  removeJob,
  enqueueUploads,
  cancelUpload,
}: UseJobActionsProps) => {
  const handleFilesSelected = useCallback((files: File[], mode: JobMode, encodingMode: EncodingMode) => {
    const newJobs = files.map((file): Job => ({
      id: createId('job'),
      file,
      filename: file.name,
      mode,
      encodingMode,
      status: 'pending',
      progress: 0,
    }))
    addJobs(newJobs)
    enqueueUploads(newJobs)
  }, [addJobs, enqueueUploads])

  const onCancel = useCallback(async (id: string) => {
    try {
      if (!cancelUpload(id)) await postJson(API.CANCEL, { jobId: id })
      updateJob(id, { status: 'error', error: t('app.status.cancelled') })
    } catch (e) {
      console.error('Failed to cancel job:', e)
    }
  }, [cancelUpload, updateJob])

  const onDelete = useCallback(async (id: string) => {
    removeJob(id)
    try {
      await postJson(API.DELETE, { jobId: id })
    } catch (e) {
      console.error('Failed to delete job:', e)
    }
  }, [removeJob])

  const onRetry = useCallback((id: string) => {
    const job = jobs.find(j => j.id === id)
    if (!job?.file) {
      console.warn('No file available for retry:', id)
      return
    }
    updateJob(id, { status: 'pending', error: null, progress: 0, mp4Url: undefined, mp3Url: undefined })
    enqueueUploads([job])
  }, [jobs, updateJob, enqueueUploads])

  const onCorrect = useCallback(async (id: string, text: string): Promise<boolean> => {
    try {
      const res = await postJson(API.CORRECT, { jobId: id, text })
      const { correctedText } = await res.json() as { correctedText: string }
      updateJob(id, { transcriptionText: correctedText })
      return true
    } catch (e) {
      console.error('Failed to correct text:', e)
      return false
    }
  }, [updateJob])

  return { handleFilesSelected, onCancel, onDelete, onRetry, onCorrect }
}
