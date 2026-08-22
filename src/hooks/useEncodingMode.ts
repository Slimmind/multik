import { useState, useEffect } from 'react'
import { EncodingMode } from '../types'
import { STORAGE_KEYS } from '../constants/storage'

export function useEncodingMode(isRPi: boolean, systemInfoLoaded: boolean) {
  const [encodingMode, setEncodingModeState] = useState<EncodingMode>('software')

  useEffect(() => {
    if (!systemInfoLoaded) return

    if (isRPi) {
      const saved = localStorage.getItem(STORAGE_KEYS.ENCODING_MODE) as EncodingMode
      setEncodingModeState(saved === 'hardware' ? 'hardware' : 'software')
    } else {
      setEncodingModeState('software')
    }
  }, [isRPi, systemInfoLoaded])

  const setEncodingMode = (mode: EncodingMode) => {
    setEncodingModeState(mode)
    localStorage.setItem(STORAGE_KEYS.ENCODING_MODE, mode)
  }

  return { encodingMode, setEncodingMode }
}
