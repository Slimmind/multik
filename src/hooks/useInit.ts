import { useState, useEffect } from 'react'
import { STORAGE_KEYS } from '../constants/storage'
import { API } from '../constants/routes'

export default function useInit() {
  const [clientId, setClientId] = useState('')
  const [isDarkTheme, setIsDarkTheme] = useState(false)
  const [isRPi, setIsRPi] = useState(false)
  const [systemInfoLoaded, setSystemInfoLoaded] = useState(false)

  useEffect(() => {
    let storedId = localStorage.getItem(STORAGE_KEYS.CLIENT_ID)
    if (!storedId) {
      storedId = `client-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
      localStorage.setItem(STORAGE_KEYS.CLIENT_ID, storedId)
    }
    setClientId(storedId)

    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME)
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const shouldBeDark = savedTheme === 'dark' || (!savedTheme && systemDark)

    if (shouldBeDark) {
      setIsDarkTheme(true)
      document.body.classList.add('dark-mode')
    } else {
      setIsDarkTheme(false)
      document.body.classList.remove('dark-mode')
    }

    fetch(API.SYSTEM_INFO)
      .then(res => res.json())
      .then((data: { isRPi: boolean }) => setIsRPi(data.isRPi))
      .catch(err => console.error('Failed to fetch system info:', err))
      .finally(() => setSystemInfoLoaded(true))
  }, [])

  const toggleTheme = () => {
    const newDark = !isDarkTheme
    setIsDarkTheme(newDark)
    document.body.classList.toggle('dark-mode', newDark)
    localStorage.setItem(STORAGE_KEYS.THEME, newDark ? 'dark' : 'light')
  }

  return { clientId, isDarkTheme, toggleTheme, isRPi, systemInfoLoaded }
}
