import React, { createContext, useContext } from 'react'

interface JobActionsContextValue {
  onCancel: (id: string) => void
  onDelete: (id: string) => void
  onRetry: (id: string) => void
  onTranscribe: (id: string, audioUrl: string) => void
  onCorrect: (id: string, text: string) => Promise<{ success: boolean; text?: string }>
}

const JobActionsContext = createContext<JobActionsContextValue | null>(null)

export const JobActionsProvider = JobActionsContext.Provider

export function useJobActionsContext(): JobActionsContextValue {
  const ctx = useContext(JobActionsContext)
  if (!ctx) throw new Error('useJobActionsContext must be used inside JobActionsProvider')
  return ctx
}
