export interface SchoolOSEventMap {
  'auth.signed_in': { userId: string; role: string }
  'auth.signed_out': { userId: string }
  'homework.created': { homeworkId: string; classId: string; teacherId: string }
  'homework.submitted': { submissionId: string; homeworkId: string; studentId: string }
  'homework.graded': { submissionId: string; studentId: string; grade: number }
  'tutoring.session_booked': { sessionId: string; tutorId: string; studentId: string }
  'tutoring.session_started': { sessionId: string }
  'chat.message_sent': { chatId: string; messageId: string; senderId: string }
  'chat.room_created': { chatId: string; participants: string[] }
  'notification.sent': { notificationId: string; userId: string; type: string }
  'attendance.marked': { studentId: string; classId: string; date: string; status: string }
  'fees.payment_received': { studentId: string; amount: number; feeId: string }
}

export type SchoolOSEventName = keyof SchoolOSEventMap
type Listener<T extends SchoolOSEventName> = (payload: SchoolOSEventMap[T]) => void

class SchoolOSEventBus {
  private listeners: Map<string, Set<Listener<any>>> = new Map()

  on<T extends SchoolOSEventName>(event: T, listener: Listener<T>): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event)!.add(listener)
    return () => this.off(event, listener)
  }

  off<T extends SchoolOSEventName>(event: T, listener: Listener<T>): void {
    this.listeners.get(event)?.delete(listener)
  }

  emit<T extends SchoolOSEventName>(event: T, payload: SchoolOSEventMap[T]): void {
    this.listeners.get(event)?.forEach(listener => {
      try { listener(payload) } catch (e) { console.error(`[SchoolOS Events] Error in "${event}":`, e) }
    })
  }

  clear(event?: SchoolOSEventName): void {
    event ? this.listeners.delete(event) : this.listeners.clear()
  }
}

export const SchoolOSEvents = new SchoolOSEventBus()