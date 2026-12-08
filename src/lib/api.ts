/**
 * Thin fetch wrapper for the Express API in `server/`.
 *
 * Everything goes through one request function so that three things stay in one
 * place: the base URL, `credentials: 'include'` (the session lives in an
 * httpOnly cookie, which the browser will not send without this), and turning a
 * non-2xx response into a thrown Error carrying the server's own message.
 */

/**
 * No API URL is compiled in by default.
 *
 * The GitHub Pages deployment is static: it has no server behind it, so pointing
 * it at `http://localhost:4000` (which only exists on the developer's own
 * machine) produced a page that rendered but could never sign anyone in. Leaving
 * this empty makes the app state that plainly instead of failing mysteriously.
 */
/**
 * Where the API lives.
 *
 * Three cases, in order:
 *  1. `VITE_API_URL` is set — the developer pointed the build at a specific host.
 *  2. A development build with no variable — the API is on this machine, so
 *     `npm run dev` works with no configuration at all.
 *  3. Anything else — an empty base, meaning same origin. This is the build the
 *     Express server hosts itself (`SERVE_CLIENT=1`): the API is on the page's own
 *     origin, so a relative path is both correct and the only option that keeps
 *     the session cookie first-party.
 *
 * The static GitHub Pages artefact falls into case 3 as well, which is why the
 * login screen states plainly that signing in cannot work there: no server is
 * answering `/api` on that host.
 */
const BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  (import.meta.env.DEV ? 'http://localhost:4000' : '')

/**
 * How many bytes an upload may be, mirroring the server's own ceiling.
 *
 * Vercel caps a function's request body at 4.5 MB, and the bytes travel base64
 * encoded, so the server lowers its limit to 3 MB there. The browser has to know
 * the same number: checking locally gives the student an instant, accurate message
 * instead of a failed upload after the whole file has been sent.
 */
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024
export const MAX_UPLOAD_MEGABYTES = 3

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      credentials: 'include',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
      ...init,
    })
  } catch {
    // "Failed to fetch" tells the user nothing useful, so say which of the two
    // situations this is: no API in this build at all, or an API that is down.
    throw new ApiError(0, 'Cannot reach the server. Is the API running?')
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }
  }

  if (!response.ok) {
    const message =
      (body as { error?: string } | null)?.error ??
      `Request failed with status ${response.status}`
    throw new ApiError(response.status, message)
  }

  return body as T
}

/* ---------- Types that mirror the server's JSON ---------- */

export type SessionUser = {
  id: string
  name: string
  email: string
  studentId: string | null
  role: 'student' | 'coordinator'
  company: string | null
  field: string | null
  completedHours: number
  requiredHours: number
  completedOn: string | null
}

export type ApiCompany = {
  id: string
  name: string
  address: string
  contactPerson: string
  field: string
  quota: number
  occupied: number
  available: number
  status: 'ACTIVE' | 'FULL' | 'INACTIVE'
}


export type DocumentSignatory = {
  name: string
  position?: string
  email?: string
  rule?: boolean
  caption?: string
}

export type DocumentBlock = {
  kind: string
  text?: string
  /** Heading lines, or signature entries, depending on `kind`. */
  lines?: string[] | DocumentSignatory[]
  items?: string[]
  rows?: [string, string][]
  caption?: string
  label?: string
}

export type IssuedDocumentRow = {
  id: string
  kind: string
  title: string
  studentName: string
  companyName: string | null
  filename: string
  size: number
  issuedByName: string
  issuedAt: string
}

export type DocumentTemplate = { id: string; title: string; audience: string }

export type ApiRequirement = {
  id: string
  name: string
  phase: 'pre' | 'post'
  file: string
  /** True when the stored bytes exist and can be downloaded. */
  hasFile: boolean
  status: 'Verified' | 'Pending Review' | 'Rejected' | 'Not Submitted'
  remarks: string | null
  submittedAt: string | null
}

export type ApiQueueRow = {
  id: string
  studentName: string
  studentId: string
  document: string
  submittedAt: string | null
  status: string
}

export type ApiCertificate = {
  id: string
  student: string
  studentName: string
  studentId: string
  company: string
  field: string
  completed: string
  issuedAt: string
}

export type ApiStatsCard = {
  key: string
  label: string
  value: number
  sub: string
}

export type ApiEligibleStudent = {
  id: string
  name: string
  studentId: string
  company: string
  field: string
  completed: string
  completedHours: number
  requiredHours: number
  certificateIssued: boolean
}

export type ApiTrackerStudent = {
  id: string
  name: string
  email: string
  studentId: string
  company: string
  field: string
  verifiedRequirements: number
  requiredRequirements: number
  completedHours: number
  requiredHours: number
}

export type ApiActivityRow = {
  id: string
  timestamp: string
  actor: string
  action: string
  target: string
  ipAddress: string
}

/* ---------- Endpoints ---------- */

export const api = {
  health: () => request<{ ok: boolean; database: string }>('/api/health'),

  login: (email: string, password: string) =>
    request<{ user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => request<{ user: SessionUser }>('/api/auth/me'),

  companies: (query?: { q?: string; field?: string; status?: string }) => {
    const params = new URLSearchParams()
    if (query?.q) params.set('q', query.q)
    if (query?.field && query.field !== 'all') params.set('field', query.field)
    if (query?.status && query.status !== 'all') params.set('status', query.status)
    const suffix = params.toString() ? `?${params}` : ''
    return request<{ companies: ApiCompany[] }>(`/api/companies${suffix}`)
  },

  createCompany: (payload: {
    name: string; address: string; contactPerson: string; field: string
    quota: number; occupied: number
  }) =>
    request<{ company: ApiCompany }>('/api/companies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCompany: (id: string, payload: Partial<{
    name: string; address: string; contactPerson: string; field: string
    quota: number; occupied: number; status: 'ACTIVE' | 'FULL' | 'INACTIVE'
  }>) =>
    request<{ company: ApiCompany }>(`/api/companies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  reserveSlot: (companyId: string) =>
    request<{ company: ApiCompany }>(`/api/companies/${companyId}/reserve`, { method: 'POST' }),

  requirements: (phase?: 'pre' | 'post') =>
    request<{ requirements: ApiRequirement[] }>(
      `/api/requirements${phase ? `?phase=${phase}` : ''}`,
    ),

  uploadRequirement: (id: string, file: string, contentBase64?: string) =>
    request<{ requirement: ApiRequirement }>(`/api/requirements/${id}/upload`, {
      method: 'POST',
      body: JSON.stringify(contentBase64 ? { file, contentBase64 } : { file }),
    }),

  /**
   * Downloads the stored bytes as a Blob.
   *
   * Read through fetch rather than a plain `<a href>` because the session is an
   * httpOnly cookie: a bare navigation would work, but it would leave the page
   * and surface a JSON error as a download if anything went wrong. This surfaces
   * the server's message as a normal thrown error instead.
   */
  requirementFile: async (id: string): Promise<Blob> => {
    const response = await fetch(`${BASE_URL}/api/requirements/${id}/file`, {
      credentials: 'include',
    })
    if (!response.ok) {
      const message = await response
        .json()
        .then((body: { error?: string }) => body.error)
        .catch(() => undefined)
      throw new ApiError(response.status, message ?? 'Could not download that document.')
    }
    return response.blob()
  },


  /** The institutional document templates this account may generate. */
  documentTemplates: () =>
    request<{ templates: DocumentTemplate[] }>('/api/documents/templates'),

  /** Rendered blocks for on-screen review, with placeholders already resolved. */
  documentPreview: (kind: string, query?: { studentId?: string; companyId?: string }) => {
    const search = new URLSearchParams()
    if (query?.studentId) search.set('studentId', query.studentId)
    if (query?.companyId) search.set('companyId', query.companyId)
    const suffix = search.toString() ? `?${search}` : ''
    return request<{ blocks: DocumentBlock[]; title: string }>(`/api/documents/${kind}/preview${suffix}`)
  },

  /** Downloads a rendered draft without recording it as issued. */
  documentPdf: async (kind: string, query?: { studentId?: string; companyId?: string }) => {
    const search = new URLSearchParams()
    if (query?.studentId) search.set('studentId', query.studentId)
    if (query?.companyId) search.set('companyId', query.companyId)
    const suffix = search.toString() ? `?${search}` : ''
    const response = await fetch(`${BASE_URL}/api/documents/${kind}/pdf${suffix}`, {
      credentials: 'include',
    })
    if (!response.ok) throw new ApiError(response.status, 'Could not render that document.')
    return response.blob()
  },

  /** Renders and stores a document; the bytes are frozen at this point. */
  issueDocument: (kind: string, body: { studentId?: string; companyId?: string }) =>
    request<{ document: IssuedDocumentRow }>(`/api/documents/${kind}/issue`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  issuedDocuments: (kind?: string) =>
    request<{ documents: IssuedDocumentRow[] }>(
      `/api/documents${kind ? `?kind=${encodeURIComponent(kind)}` : ''}`,
    ),

  issuedDocumentFile: async (id: string): Promise<Blob> => {
    const response = await fetch(`${BASE_URL}/api/documents/${id}/file`, {
      credentials: 'include',
    })
    if (!response.ok) throw new ApiError(response.status, 'Could not download that document.')
    return response.blob()
  },

  /** Fields printed on the generated letters, owned by the student. */
  saveProfile: (fields: Record<string, string | null>) =>
    request<{ student: Record<string, unknown> }>('/api/students/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(fields),
    }),

  queue: () => request<{ queue: ApiQueueRow[] }>('/api/requirements/queue'),

  review: (id: string, decision: 'Verified' | 'Rejected', remarks?: string) =>
    request<{ requirement: ApiRequirement }>(`/api/requirements/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, remarks }),
    }),

  myCertificate: () => request<{ certificate: ApiCertificate | null }>('/api/certificates/me'),

  certificates: () => request<{ certificates: ApiCertificate[] }>('/api/certificates'),

  issueCertificates: (studentIds: string[]) =>
    request<{ issued: ApiCertificate[]; skipped: { studentId: string; reason: string }[] }>(
      '/api/certificates',
      { method: 'POST', body: JSON.stringify({ studentIds }) },
    ),

  eligibleStudents: () =>
    request<{ students: ApiEligibleStudent[] }>('/api/students/eligible'),

  students: () => request<{ students: ApiTrackerStudent[] }>('/api/students'),

  stats: () => request<{ stats: ApiStatsCard[] }>('/api/stats'),

  activity: (page = 1, limit = 50) =>
    request<{ activity: ApiActivityRow[]; total: number; page: number; limit: number }>(
      `/api/activity?page=${page}&limit=${limit}`,
    ),
}
