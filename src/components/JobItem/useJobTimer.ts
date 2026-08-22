import { useState, useEffect } from 'react'
import { Job } from '../../types'
import { formatDuration } from '../../utils/format'

export function useJobTimer(job: Job): string {
  const [displayDuration, setDisplayDuration] = useState('')

  useEffect(() => {
    if (job.status === 'completed' && job.duration) {
      setDisplayDuration(job.duration)
      return
    }

    if (job.status !== 'processing' || !job.startTime) {
      setDisplayDuration('')
      return
    }

    const update = () => setDisplayDuration(formatDuration(Date.now() - job.startTime!))
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [job.status, job.startTime, job.duration])

  return displayDuration
}
