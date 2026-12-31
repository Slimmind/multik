import { useState, useCallback, useEffect, useRef } from 'react'
import { Job } from '../types'
import { t } from '../locales/i18n'

// A job being re-uploaded still has its previous, failed state on the server
const isOutdated = (local: Job, server: Job) =>
  (local.status === 'pending' || local.status === 'uploading') && server.status === 'error'

function fromServer(job: Job): Job {
  return job.status === 'cancelled' ? { ...job, status: 'error', error: t('app.status.cancelled') } : job
}

function mergeJobs(localJobs: Job[], serverJobs: Job[]): Job[] {
  const incoming = new Map(serverJobs.map(job => [job.id, fromServer(job)]))
  const merged = localJobs.map(job => {
    const update = incoming.get(job.id)
    incoming.delete(job.id)
    return update && !isOutdated(job, update) ? { ...job, ...update } : job
  })
  return [...merged, ...incoming.values()]
}

export const useJobs = () => {
  const [jobs, setJobs] = useState<Job[]>([])
  const requestedTexts = useRef(new Set<string>())

  const addJobs = useCallback((newJobs: Job[]) => {
    setJobs(prev => [...newJobs, ...prev])
  }, [])

  const updateJob = useCallback((id: string, updates: Partial<Job>) => {
    setJobs(prev => prev.map(job => job.id === id ? { ...job, ...updates } : job))
  }, [])

  // Upload events may arrive after the server has already reported a newer status through the socket
  const updateUploadingJob = useCallback((id: string, updates: Partial<Job>) => {
    setJobs(prev => prev.map(job => job.id === id && job.status === 'uploading' ? { ...job, ...updates } : job))
  }, [])

  const removeJob = useCallback((id: string) => {
    setJobs(prev => prev.filter(job => job.id !== id))
  }, [])

  const moveToTop = useCallback((id: string) => {
    setJobs(prev => {
      const job = prev.find(j => j.id === id)
      if (!job || job === prev[0]) return prev
      return [job, ...prev.filter(j => j !== job)]
    })
  }, [])

  const syncJobs = useCallback((serverJobs: Job[]) => {
    setJobs(prev => mergeJobs(prev, serverJobs))
  }, [])

  useEffect(() => {
    for (const { id, mode, status, url, transcriptionText } of jobs) {
      const hasText = mode === 'transcription' || mode === 'complex'
      if (!hasText || status !== 'completed' || !url || transcriptionText || requestedTexts.current.has(id)) continue

      requestedTexts.current.add(id)
      fetch(url)
        .then(r => r.text())
        .then(transcriptionText => updateJob(id, { transcriptionText }))
        .catch(e => console.error('Failed to fetch transcription text:', e))
    }
  }, [jobs, updateJob])

  return { jobs, addJobs, updateJob, updateUploadingJob, removeJob, moveToTop, syncJobs }
}
