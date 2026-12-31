import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach, mock } from 'bun:test'
import { useJobs } from './useJobs'
import { Job } from '../types'

const job = (id: string, extra: Partial<Job> = {}): Job => ({
  id,
  filename: `${id}.mp4`,
  mode: 'video',
  status: 'pending',
  progress: 0,
  ...extra,
})

describe('useJobs Hook', () => {
  const originalFetch = global.fetch
  const fetchMock = mock(() => Promise.resolve(new Response('текст')))

  beforeEach(() => {
    fetchMock.mockClear()
    global.fetch = fetchMock as unknown as typeof fetch
  })
  afterEach(() => {
    global.fetch = originalFetch
  })

  it('should start empty and not request previous jobs', () => {
    const { result } = renderHook(() => useJobs())
    expect(result.current.jobs).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('should add, move and remove jobs', () => {
    const { result } = renderHook(() => useJobs())
    const ids = () => result.current.jobs.map(j => j.id)

    act(() => result.current.addJobs([job('a'), job('b')]))
    act(() => result.current.addJobs([job('c')]))
    expect(ids()).toEqual(['c', 'a', 'b'])

    act(() => result.current.moveToTop('b'))
    expect(ids()).toEqual(['b', 'c', 'a'])

    act(() => result.current.removeJob('c'))
    expect(ids()).toEqual(['b', 'a'])
  })

  it('should load the text of a completed transcription once', async () => {
    const { result } = renderHook(() => useJobs())
    act(() => result.current.addJobs([job('a', { mode: 'transcription' })]))
    act(() => result.current.updateJob('a', { status: 'completed', url: '/output/a.txt' }))

    await waitFor(() => expect(result.current.jobs[0].transcriptionText).toBe('текст'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('should restore jobs from the server and keep corrected text', () => {
    const { result } = renderHook(() => useJobs())
    act(() => result.current.syncJobs([
      job('a', { status: 'processing', progress: 40 }),
      job('b', { mode: 'transcription', status: 'completed', url: '/output/b.txt', transcriptionText: 'исправлено' }),
      job('c', { status: 'cancelled' }),
    ]))

    expect(result.current.jobs.map(j => [j.id, j.status, j.progress])).toEqual([
      ['a', 'processing', 40], ['b', 'completed', 0], ['c', 'error', 0],
    ])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('should not let late upload events override the server status', () => {
    const { result } = renderHook(() => useJobs())
    act(() => result.current.addJobs([job('a', { status: 'uploading' }), job('b', { status: 'uploading' })]))
    act(() => result.current.updateJob('a', { status: 'processing', progress: 5 }))
    act(() => {
      result.current.updateUploadingJob('a', { status: 'queued', progress: 0 })
      result.current.updateUploadingJob('b', { status: 'queued', progress: 0 })
    })

    expect(result.current.jobs[0]).toMatchObject({ status: 'processing', progress: 5 })
    expect(result.current.jobs[1].status).toBe('queued')
  })

  it('should accept the server status of an uploaded job on reconnect', () => {
    const { result } = renderHook(() => useJobs())
    act(() => result.current.addJobs([job('a', { status: 'uploading' })]))
    act(() => result.current.syncJobs([job('a', { status: 'queued' })]))
    expect(result.current.jobs[0].status).toBe('queued')
  })

  it('should update known jobs on reconnect without touching pending uploads', () => {
    const { result } = renderHook(() => useJobs())
    const file = new File([], 'a.mp4')
    act(() => result.current.addJobs([
      job('a', { status: 'processing', file }),
      job('b', { status: 'uploading', progress: 10 }),
    ]))
    act(() => result.current.syncJobs([
      job('b', { status: 'error' }),
      job('a', { status: 'completed', url: '/output/a.mp4' }),
    ]))

    expect(result.current.jobs).toHaveLength(2)
    expect(result.current.jobs[0]).toMatchObject({ id: 'a', status: 'completed', file })
    expect(result.current.jobs[1]).toMatchObject({ id: 'b', status: 'uploading', progress: 10 })
  })
})
