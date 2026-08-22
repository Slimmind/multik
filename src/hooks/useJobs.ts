import { useState, useCallback, useEffect, useRef } from 'react'
import { Job } from '../types'
import { API } from '../constants/routes'

export const useJobs = (clientId: string | null) => {
  const [jobs, setJobs] = useState<Job[]>([])
  const fetchingText = useRef<Set<string>>(new Set())

  const updateJob = useCallback((id: string, updates: Partial<Job>) => {
    setJobs(prev => prev.map(job => job.id === id ? { ...job, ...updates } : job))
  }, [])

  const moveToTop = useCallback((id: string) => {
    setJobs(prev => {
      const idx = prev.findIndex(j => j.id === id)
      if (idx <= 0) return prev
      const job = prev[idx]
      const newJobs = [...prev]
      newJobs.splice(idx, 1)
      newJobs.unshift(job)
      return newJobs
    })
  }, [])

  useEffect(() => {
    if (!clientId) return;

    const fetchJobs = async () => {
      try {
        const res = await fetch(API.JOBS(clientId))
        if (res.ok) {
          const data = await res.json()
          setJobs(data)
        }
      } catch (e) {
        console.error("[useJobs] Failed to fetch jobs", e)
      }
    }
    fetchJobs()
  }, [clientId])

  useEffect(() => {
    const pending = jobs.filter(
      job =>
        (job.mode === 'transcription' || job.mode === 'complex') &&
        job.status === 'completed' &&
        job.url &&
        !job.transcriptionText &&
        !job.fetchedText &&
        !fetchingText.current.has(job.id)
    )
    pending.forEach(job => {
      fetchingText.current.add(job.id)
      updateJob(job.id, { fetchedText: true })
      fetch(job.url!)
        .then(r => r.text())
        .then(text => updateJob(job.id, { transcriptionText: text }))
        .catch(e => console.error(e))
        .finally(() => fetchingText.current.delete(job.id))
    })
  }, [jobs, updateJob])

  return { jobs, setJobs, updateJob, moveToTop }
}
