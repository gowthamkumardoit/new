import type { SchoolOSTheme } from '../types'

export const defaultTheme: SchoolOSTheme = {
  primaryColor: '#2563EB',
  secondaryColor: '#7C3AED',
  accentColor: '#F59E0B',
  fontFamily: 'Inter, system-ui, sans-serif',
  borderRadius: 'md',
  schoolName: 'SchoolOS',
}

export function mergeTheme(custom?: Partial<SchoolOSTheme>): SchoolOSTheme {
  return { ...defaultTheme, ...custom }
}

export function applyThemeToCSSVars(theme: SchoolOSTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.setProperty('--schoolos-primary', theme.primaryColor)
  root.style.setProperty('--schoolos-secondary', theme.secondaryColor)
  root.style.setProperty('--schoolos-accent', theme.accentColor)
  root.style.setProperty('--schoolos-font', theme.fontFamily)
}