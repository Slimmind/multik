import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'bun:test'
import { useTheme } from './useTheme'

const mockSystemTheme = (dark: boolean) => {
  window.matchMedia = ((query: string) => ({ matches: dark, media: query })) as typeof window.matchMedia
}

describe('useTheme Hook', () => {
  beforeEach(() => {
    localStorage.clear()
    mockSystemTheme(false)
  })

  it('should follow the system theme when nothing is saved', () => {
    mockSystemTheme(true)
    const { result } = renderHook(() => useTheme())
    expect(result.current.isDarkTheme).toBe(true)
  })

  it('should prefer the saved theme over the system one', () => {
    mockSystemTheme(true)
    localStorage.setItem('theme', 'light')
    const { result } = renderHook(() => useTheme())
    expect(result.current.isDarkTheme).toBe(false)
  })

  it('should toggle theme and update localStorage', () => {
    const { result } = renderHook(() => useTheme())
    expect(result.current.isDarkTheme).toBe(false)

    act(() => result.current.toggleTheme())
    expect(result.current.isDarkTheme).toBe(true)
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(document.body.classList.contains('dark-mode')).toBe(true)

    act(() => result.current.toggleTheme())
    expect(result.current.isDarkTheme).toBe(false)
    expect(localStorage.getItem('theme')).toBe('light')
    expect(document.body.classList.contains('dark-mode')).toBe(false)
  })
})
