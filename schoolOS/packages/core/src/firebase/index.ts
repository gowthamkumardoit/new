import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app'
import { getAuth, Auth } from 'firebase/auth'
import { getFirestore, Firestore } from 'firebase/firestore'
import { getStorage, FirebaseStorage } from 'firebase/storage'
import type { SchoolOSConfig } from '../types'

let _app: FirebaseApp | null = null
let _auth: Auth | null = null
let _db: Firestore | null = null
let _storage: FirebaseStorage | null = null

export function initializeFirebase(config: SchoolOSConfig['firebaseConfig']): FirebaseApp {
  // If already initialized, return existing app
  if (_app) return _app

  // Use existing Firebase app if one exists, otherwise create new
  _app = getApps().length === 0 ? initializeApp(config) : getApp()
  return _app
}

export function getFirebaseApp(): FirebaseApp {
  // Try to get existing app even if _app is null
  if (!_app) {
    const apps = getApps()
    if (apps.length > 0) {
      _app = apps[0]
      return _app
    }
    throw new Error('[SchoolOS] Firebase not initialized. Wrap your app with <SchoolOSProvider>')
  }
  return _app
}

export function getFirebaseAuth(): Auth {
  if (!_auth) _auth = getAuth(getFirebaseApp())
  return _auth
}

export function getFirebaseDb(): Firestore {
  if (!_db) _db = getFirestore(getFirebaseApp())
  return _db
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!_storage) _storage = getStorage(getFirebaseApp())
  return _storage
}

export {
  doc, collection, getDoc, getDocs, setDoc, updateDoc,
  deleteDoc, addDoc, query, where, orderBy, limit,
  onSnapshot, serverTimestamp, Timestamp, writeBatch, startAfter
} from 'firebase/firestore'

export {
  ref, uploadBytes, getDownloadURL, deleteObject
} from 'firebase/storage'

export {
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile,
  sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup
} from 'firebase/auth'