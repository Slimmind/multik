import { useCallback, useEffect, useRef } from 'react'
import { Job } from '../types'
import { t } from '../locales/i18n'
import { API } from '../constants/routes'

function getErrorMessage(xhr: XMLHttpRequest): string {
  try {
    return JSON.parse(xhr.responseText).error || t('app.upload.error_generic')
  } catch {
    return t('app.upload.error_generic')
  }
}

type UpdateJob = (id: string, updates: Partial<Job>) => void

export default function useUploadQueue(
  clientId: string,
  updateJob: UpdateJob,
  updateUploadingJob: UpdateJob,
) {
  const queue = useRef<Job[]>([])
  const active = useRef<{ id: string; xhr: XMLHttpRequest } | null>(null)

  const processQueue = useCallback(() => {
    if (active.current) return
    const job = queue.current.shift()
    if (!job?.file) return

    const { id } = job
    const finish = () => {
      active.current = null
      processQueue()
    }

    const fd = new FormData()
    fd.append('video', job.file)
    fd.append('clientId', clientId)
    fd.append('jobId', id)
    fd.append('mode', job.mode)
    if (job.encodingMode) fd.append('encodingMode', job.encodingMode)

    const xhr = new XMLHttpRequest()
    active.current = { id, xhr }
    updateJob(id, { status: 'uploading' })

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) updateUploadingJob(id, { progress: Math.round((e.loaded / e.total) * 100) })
    }
    xhr.onload = () => {
      updateUploadingJob(id, xhr.status === 200
        ? { status: 'queued', progress: 0 }
        : { status: 'error', error: getErrorMessage(xhr) })
      finish()
    }
    xhr.onerror = () => {
      updateUploadingJob(id, { status: 'error', error: t('app.upload.network_error') })
      finish()
    }
    xhr.onabort = finish

    xhr.open('POST', API.UPLOAD, true)
    xhr.send(fd)
  }, [clientId, updateJob, updateUploadingJob])

  const enqueueUploads = useCallback((jobs: Job[]) => {
    queue.current.push(...jobs)
    processQueue()
  }, [processQueue])

  const cancelUpload = useCallback((id: string): boolean => {
    if (active.current?.id === id) {
      active.current.xhr.abort()
      return true
    }

    const index = queue.current.findIndex(job => job.id === id)
    if (index === -1) return false
    queue.current.splice(index, 1)
    return true
  }, [])

  // A reload interrupts uploads, and the browser does not keep the selected files
  useEffect(() => {
    const warnAboutUploads = (e: BeforeUnloadEvent) => {
      if (active.current || queue.current.length > 0) e.preventDefault()
    }
    window.addEventListener('beforeunload', warnAboutUploads)
    return () => window.removeEventListener('beforeunload', warnAboutUploads)
  }, [])

  return { enqueueUploads, cancelUpload }
}
