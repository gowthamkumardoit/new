// ─── User Roles ───────────────────────────────────────────────

export type UserRole = 'student' | 'teacher' | 'parent' | 'tutor' | 'admin'

export interface SchoolOSUser {
  uid: string
  email: string
  displayName: string
  photoURL?: string
  role: UserRole
  schoolId: string
  createdAt: Date
  updatedAt: Date
  isActive: boolean
}

export interface StudentProfile extends SchoolOSUser {
  role: 'student'
  classId: string
  rollNumber: string
  parentIds: string[]
}

export interface TeacherProfile extends SchoolOSUser {
  role: 'teacher'
  subjects: string[]
  classIds: string[]
  employeeId: string
}

export interface ParentProfile extends SchoolOSUser {
  role: 'parent'
  studentIds: string[]
  phone?: string
}

export interface TutorProfile extends SchoolOSUser {
  role: 'tutor'
  subjects: string[]
  rating?: number
  bio?: string
}

// ─── School ───────────────────────────────────────────────────

export interface School {
  id: string
  name: string
  logoURL?: string
  phone?: string
  email?: string
  timezone: string
  createdAt: Date
  isActive: boolean
  modules: SchoolOSModuleId[]
}

// ─── Shared ───────────────────────────────────────────────────

export interface Attachment {
  name: string
  url: string
  type: 'image' | 'pdf' | 'doc' | 'video' | 'audio' | 'other'
  sizeBytes?: number
}

export type SchoolOSModuleId =
  | 'chat'
  | 'homework'
  | 'tutoring'
  | 'notifications'
  | 'attendance'
  | 'fees'
  | 'analytics'

// ─── Theme ────────────────────────────────────────────────────

export interface SchoolOSTheme {
  primaryColor: string
  secondaryColor: string
  accentColor: string
  fontFamily: string
  borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'full'
  logoURL?: string
  schoolName: string
}

// ─── Config ───────────────────────────────────────────────────

export interface SchoolOSConfig {
  firebaseConfig: {
    apiKey: string
    authDomain: string
    projectId: string
    storageBucket: string
    messagingSenderId: string
    appId: string
    measurementId?: string
  }
  schoolId: string
  env?: 'development' | 'staging' | 'production'
  theme?: Partial<SchoolOSTheme>
  enabledModules?: SchoolOSModuleId[]
}