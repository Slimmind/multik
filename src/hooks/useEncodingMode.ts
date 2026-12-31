import { useState, useEffect } from 'react'
import { EncodingMode } from '../types'
import { API } from '../constants/routes'
import { STORAGE_KEYS } from '../constants/storage'

export function useEncodingMode() {
  const [isRPi, setIsRPi] = useState(false)
  const [encodingMode, setEncodingModeState] = useState<EncodingMode>('software')

  useEffect(() => {
    fetch(API.SYSTEM_INFO)
      .then(res => res.json())
      .then((data: { isRPi: boolean }) => {
        setIsRPi(data.isRPi)
        if (data.isRPi && localStorage.getItem(STORAGE_KEYS.ENCODING_MODE) === 'hardware') {
          setEncodingModeState('hardware')
        }
      })
      .catch(err => console.error('Failed to fetch system info:', err))
  }, [])

  const setEncodingMode = (mode: EncodingMode) => {
    setEncodingModeState(mode)
    localStorage.setItem(STORAGE_KEYS.ENCODING_MODE, mode)
  }

  return { isRPi, encodingMode, setEncodingMode }
}
