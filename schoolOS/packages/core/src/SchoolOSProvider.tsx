'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { initializeFirebase } from './firebase'
import { AuthProvider } from './auth/index'
import { mergeTheme, applyThemeToCSSVars } from './theme'
import type { SchoolOSConfig, SchoolOSTheme, SchoolOSModuleId } from './types'

interface SchoolOSContextValue {
  schoolId: string
  theme: SchoolOSTheme
  enabledModules: SchoolOSModuleId[]
  isReady: boolean
}

const SchoolOSContext = createContext<SchoolOSContextValue | null>(null)

export function SchoolOSProvider({ config, children }: { config: SchoolOSConfig; children: React.ReactNode }) {
  const theme = mergeTheme(config.theme)
  const enabledModules = config.enabledModules ?? []

  // Initialize Firebase immediately — not inside useEffect
  // This runs on client side when the module is first loaded
  initializeFirebase(config.firebaseConfig)

  useEffect(() => {
    applyThemeToCSSVars(theme)
    if (config.env === 'development') {
      console.log('[SchoolOS] ✓ Initialized', { schoolId: config.schoolId, modules: enabledModules })
    }
  }, [])

  return (
    <SchoolOSContext.Provider value={{ schoolId: config.schoolId, theme, enabledModules, isReady: true }}>
      <AuthProvider schoolId={config.schoolId}>
        {children}
      </AuthProvider>
    </SchoolOSContext.Provider>
  )
}

export function useSchoolOS() {
  const ctx = useContext(SchoolOSContext)
  if (!ctx) throw new Error('[SchoolOS] useSchoolOS must be used inside <SchoolOSProvider>')
  return ctx
}

export function useIsModuleEnabled(moduleId: SchoolOSModuleId): boolean {
  const { enabledModules } = useSchoolOS()
  return enabledModules.includes(moduleId)
}