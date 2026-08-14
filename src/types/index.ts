export interface UserSession {
  id: string
  name?: string | null
  email?: string | null
  image?: string | null
  role?: string
  schoolId?: string | null
}

export interface AcademicHierarchySummary {
  gradeName: string
  subjectName: string
  chapterTitle: string
  topicTitle: string
}
