import { render, fireEvent } from '@testing-library/react'
import { describe, it, expect, jest } from 'bun:test'
import { JobItem } from './JobItem'
import { JobActionsProvider } from '../../context/JobActionsContext'
import { Job } from '../../types'
import { t } from '../../locales/i18n'

const mockJob: Job = {
  id: 'job-1',
  filename: 'test-video.mp4',
  mode: 'video',
  status: 'completed',
  progress: 100,
  url: '/output/test-video.mp4',
}

const mockActions = {
  onDelete: jest.fn(),
  onCancel: jest.fn(),
  onRetry: jest.fn(),
  onCorrect: jest.fn().mockResolvedValue(true),
}

const renderWithContext = (job: Job) =>
  render(
    <JobActionsProvider value={mockActions}>
      <JobItem job={job} />
    </JobActionsProvider>
  )

describe('JobItem Component', () => {
  it('renders filename and status text correctly', () => {
    const { getByText } = renderWithContext(mockJob)
    expect(getByText(/test-video.mp4/)).toBeInTheDocument()
    expect(getByText(new RegExp(t('app.status.completed')))).toBeInTheDocument()
  })

  it('calls onDelete when delete button is clicked', () => {
    const { getByTitle } = renderWithContext(mockJob)
    const deleteBtn = getByTitle(t('app.actions.delete'))
    fireEvent.click(deleteBtn)
    expect(mockActions.onDelete).toHaveBeenCalledWith('job-1')
  })

  it('shows error message when job status is error', () => {
    const errorJob: Job = { ...mockJob, status: 'error', error: 'Something went wrong', file: new File([], 'a.mp4') }
    const { getByText } = renderWithContext(errorJob)
    expect(getByText(new RegExp(`${t('app.status.error')}: Something went wrong`))).toBeInTheDocument()
    expect(getByText(t('app.actions.retry'))).toBeInTheDocument()
  })

  it('hides retry when the source file is not available', () => {
    const { queryByText } = renderWithContext({ ...mockJob, status: 'error' })
    expect(queryByText(t('app.actions.retry'))).toBeNull()
  })

  it('shows progress when uploading', () => {
    const uploadingJob: Job = { ...mockJob, status: 'uploading', progress: 45 }
    const { getByText } = renderWithContext(uploadingJob)
    expect(getByText(new RegExp(`${t('app.status.uploading')}... 45%`))).toBeInTheDocument()
    expect(getByText(t('app.actions.cancel'))).toBeInTheDocument()
  })

  it('shows waiting message when queued', () => {
    const queuedJob: Job = { ...mockJob, status: 'queued' }
    const { getByText } = renderWithContext(queuedJob)
    expect(getByText(t('app.status.queued'))).toBeInTheDocument()
  })
})
