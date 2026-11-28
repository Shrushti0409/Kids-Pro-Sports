import { useCallback, useEffect, useState } from 'react'
import { api, getApiErrorMessage, initializeCsrfCookie } from '../services/api'
import AuthContext from './authContextValue'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [sessionError, setSessionError] = useState('')

  const syncSession = useCallback(async () => {
    try {
      const response = await api.get('/me')
      setUser(response.data.data.user)
      setSessionError('')
      setStatus('authenticated')
    } catch (error) {
      setUser(null)

      if (error.response?.status === 401) {
        setStatus('unauthenticated')
        return
      }

      setStatus('error')
      setSessionError(
        getApiErrorMessage(error, 'Unable to verify your session with the server.'),
      )
    }
  }, [])

  useEffect(() => {
    let active = true

    api.get('/me')
      .then((response) => {
        if (!active) return
        setUser(response.data.data.user)
        setSessionError('')
        setStatus('authenticated')
      })
      .catch((error) => {
        if (!active) return
        setUser(null)

        if (error.response?.status === 401) {
          setStatus('unauthenticated')
          return
        }

        setStatus('error')
        setSessionError(
          getApiErrorMessage(error, 'Unable to verify your session with the server.'),
        )
      })

    return () => {
      active = false
    }
  }, [])

  const refreshUser = useCallback(async () => {
    setStatus('loading')
    await syncSession()
  }, [syncSession])

  const login = async (credentials) => {
    await initializeCsrfCookie()
    const response = await api.post('/login', credentials)
    const authenticatedUser = response.data.data.user
    setUser(authenticatedUser)
    setSessionError('')
    setStatus('authenticated')
    return authenticatedUser
  }

  const logout = async () => {
    await api.post('/logout')
    setUser(null)
    setSessionError('')
    setStatus('unauthenticated')
  }

  return (
    <AuthContext.Provider
      value={{ user, status, sessionError, login, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  )
}
