import { useState, useEffect } from 'react'
import { STORAGE_KEYS } from '../constants/storage'

function getInitialTheme(): boolean {
  const saved = localStorage.getItem(STORAGE_KEYS.THEME)
  if (saved) return saved === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function useTheme() {
  const [isDarkTheme, setIsDarkTheme] = useState(getInitialTheme)

  useEffect(() => {
    document.body.classList.toggle('dark-mode', isDarkTheme)
  }, [isDarkTheme])

  const toggleTheme = () => {
    const newDark = !isDarkTheme
    setIsDarkTheme(newDark)
    localStorage.setItem(STORAGE_KEYS.THEME, newDark ? 'dark' : 'light')
  }

  return { isDarkTheme, toggleTheme }
}
