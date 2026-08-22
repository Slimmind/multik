import React from 'react'
import JobItem from '../JobItem'
import { Job, JobMode } from '../../types'
import './job-list.styles.css'

interface JobListProps {
  jobs: Job[]
  mode: JobMode
}

export const JobList = React.memo(({ jobs, mode }: JobListProps) => {
  const filteredJobs = jobs.filter(job => job.mode === mode)
  if (filteredJobs.length === 0) return null

  return (
    <ul className='file-list'>
      {filteredJobs.map(job => (
        <JobItem key={job.id} job={job} />
      ))}
    </ul>
  )
})

JobList.displayName = 'JobList'

export default JobList
