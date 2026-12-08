import { useEffect, useMemo, useState } from 'react'
import { api, ApiError, type DocumentBlock, type DocumentSignatory, type IssuedDocumentRow, type DocumentTemplate } from '../lib/api'
import { downloadTextFile } from '../lib/csv'
import { Badge, Icon } from '../components/primitives'
import { EmptyState } from '../components/feedback'
import { PageHeading } from '../components/shared'

type Props = {
  role: 'student' | 'coordinator'
  /** Coordinator screens let the document be issued and filed; student screens do not. */
  canIssue: boolean
}

/**
 * Renders KLD's four institutional forms from live records.
 *
 * The previous version of this feature printed a generic letterhead: a heading, a
 * body paragraph and a signature rule. The real forms have fixed institutional
 * wording, a signatory chain that must appear in order, and — for the Memorandum
 * of Agreement — sixteen articles and a notarial acknowledgment. They are
 * therefore rendered server-side from templates that hold the office's exact text,
 * and this screen only lays out the resolved blocks.
 *
 * Preview and PDF come from the same rendered blocks, so what is reviewed here is
 * what the file contains.
 */
export function DocumentsGeneratorPage({ role, canIssue }: Props) {
  const [templates, setTemplates] = useState<DocumentTemplate[]>([])
  const [activeKind, setActiveKind] = useState<string | null>(null)
  const [blocks, setBlocks] = useState<DocumentBlock[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [working, setWorking] = useState<'pdf' | 'issue' | null>(null)
  const [note, setNote] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null)
  const [issued, setIssued] = useState<IssuedDocumentRow[]>([])

  // Students point the generator at a specific placement; a coordinator may issue
  // against any student. The picker is only shown to a coordinator.
  const [students, setStudents] = useState<{ id: string; name: string; company?: string | null }[]>([])
  const [selectedStudentId, setSelectedStudentId] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { templates: list } = await api.documentTemplates()
        if (cancelled) return
        setTemplates(list)
        setActiveKind(current => current ?? list[0]?.id ?? null)
        if (canIssue) {
          const { students: eligible } = await api.eligibleStudents()
          if (!cancelled) {
            setStudents(eligible)
            setSelectedStudentId(current => current || eligible[0]?.id || '')
          }
        }
      } catch (caught) {
        if (!cancelled) setError(caught instanceof ApiError ? caught.message : 'Could not load the document templates.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [canIssue])

  const query = useMemo(
    () => (role === 'coordinator' && selectedStudentId ? { studentId: selectedStudentId } : undefined),
    [role, selectedStudentId],
  )

  // Re-render the preview whenever the template or the chosen student changes.
  useEffect(() => {
    if (!activeKind) return
    let cancelled = false
    setBlocks([])
    setNote(null)
    ;(async () => {
      try {
        const { blocks: rendered } = await api.documentPreview(activeKind, query)
        if (!cancelled) setBlocks(rendered)
      } catch (caught) {
        if (!cancelled) setError(caught instanceof ApiError ? caught.message : 'Could not render that document.')
      }
    })()
    return () => { cancelled = true }
  }, [activeKind, query])

  const refreshIssued = async () => {
    try {
      const { documents } = await api.issuedDocuments()
      setIssued(documents)
    } catch {
      // A failed list refresh must not wipe the preview the user is reading.
    }
  }

  useEffect(() => { if (canIssue) void refreshIssued() }, [canIssue])

  const downloadDraft = async () => {
    if (!activeKind) return
    setWorking('pdf')
    setNote(null)
    try {
      const blob = await api.documentPdf(activeKind, query)
      const bytes = new Uint8Array(await blob.arrayBuffer())
      downloadTextFile(`${activeKind}.pdf`, bytes, 'application/pdf')
      setNote({ tone: 'ok', message: 'Draft downloaded. It has not been recorded as issued.' })
    } catch (caught) {
      setNote({ tone: 'error', message: caught instanceof ApiError ? caught.message : 'Could not render the PDF.' })
    } finally {
      setWorking(null)
    }
  }

  const issue = async () => {
    if (!activeKind) return
    setWorking('issue')
    setNote(null)
    try {
      const { document } = await api.issueDocument(activeKind, { studentId: selectedStudentId || undefined })
      setNote({ tone: 'ok', message: `${document.title} issued for ${document.studentName}.` })
      await refreshIssued()
    } catch (caught) {
      setNote({ tone: 'error', message: caught instanceof ApiError ? caught.message : 'Could not issue that document.' })
    } finally {
      setWorking(null)
    }
  }

  const downloadIssued = async (row: IssuedDocumentRow) => {
    try {
      const blob = await api.issuedDocumentFile(row.id)
      downloadTextFile(row.filename, new Uint8Array(await blob.arrayBuffer()), 'application/pdf')
    } catch (caught) {
      setNote({ tone: 'error', message: caught instanceof ApiError ? caught.message : 'Could not download that document.' })
    }
  }

  if (loading) return <div className="empty-state">Loading document templates…</div>
  if (error) return <EmptyState icon="file" title="Could not load the templates" body={error}/>

  return <>
    <PageHeading
      title="Institutional documents"
      sub="Rendered from live records using the office's own templates."
      action={<Badge tone="emerald">Official wording</Badge>}
    />

    <div className="tabs">
      {templates.map(template =>
        <button
          key={template.id}
          className={activeKind === template.id ? 'active' : ''}
          aria-pressed={activeKind === template.id}
          onClick={() => setActiveKind(template.id)}
        >
          <span className="tab-label">{template.title}</span>
          <span className="tab-label-short">{template.title.split(' ').slice(0, 2).join(' ')}</span>
        </button>,
      )}
    </div>

    {viewerWarning(activeKind)}

    {canIssue && students.length > 0 && activeKind !== 'moa' && activeKind !== 'introduction' && (
      <div className="filterbar">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
          Student
          <select value={selectedStudentId} onChange={event => setSelectedStudentId(event.target.value)}>
            {students.map(student =>
              <option key={student.id} value={student.id}>
                {student.name}{student.company ? ` — ${student.company}` : ''}
              </option>,
            )}
          </select>
        </label>
      </div>
    )}

    <div className="doc-generator">
      <section className="panel doc-preview-panel">
        <div className="panel-head">
          <div><h2>Preview</h2><p>Every field resolved from the database</p></div>
        </div>
        <div className="paper official">
          {blocks.length
            ? <DocumentView blocks={blocks}/>
            : <p className="document-note">Rendering…</p>}
        </div>
      </section>

      <aside className="panel doc-actions">
        <h2>Actions</h2>
        <button className="btn btn-outline btn-full" onClick={() => void downloadDraft()} disabled={working !== null}>
          <Icon name="download"/> {working === 'pdf' ? 'Rendering…' : 'Download draft PDF'}
        </button>
        <p className="doc-hint">A draft is not recorded anywhere. Use it to check the wording before issuing.</p>

        {canIssue && <>
          <button className="btn btn-success btn-full" onClick={() => void issue()} disabled={working !== null}>
            <Icon name="check"/> {working === 'issue' ? 'Issuing…' : 'Issue and file this document'}
          </button>
          <p className="doc-hint">
            Issuing stores the exact bytes against the student, so a later profile edit cannot change
            what the host partner received.
          </p>
        </>}

        {note && <div
          className={note.tone === 'error' ? 'validation error' : 'validation success'}
          role={note.tone === 'error' ? 'alert' : 'status'}
        >{note.message}</div>}

        {canIssue && <div className="issued-list">
          <h3>Issued documents</h3>
          {!issued.length && <p className="doc-hint">Nothing issued yet.</p>}
          {issued.map(row =>
            <button key={row.id} className="issued-row" onClick={() => void downloadIssued(row)}>
              <Icon name="file"/>
              <span>
                <b>{row.title}</b>
                <small>{row.studentName} · {new Date(row.issuedAt).toLocaleDateString()}</small>
              </span>
              <Icon name="download"/>
            </button>,
          )}
        </div>}
      </aside>
    </div>
  </>
}

/** A note where a template has fields this build cannot fill from records. */
function viewerWarning(kind: string | null) {
  if (kind !== 'moa' && kind !== 'introduction') return null
  return <div className="compliance-note">
    <Icon name="shield"/>
    <div>
      <b>Institutional instrument</b>
      <span>
        {kind === 'moa'
          ? 'The full sixteen-article agreement, including the notarial acknowledgment. Have legal counsel review it before it is executed.'
          : 'The introduction letter names the office and areas of cooperation; edit those in the template before issuing.'}
      </span>
    </div>
  </div>
}

/** Lays out resolved blocks the way the printed page reads. */
function DocumentView({ blocks }: { blocks: DocumentBlock[] }) {
  return <div className="official-body">
    {blocks.map((block, index) => {
      switch (block.kind) {
        case 'title':
          return <h1 key={index} className="official-title">{block.text}</h1>
        case 'article':
          return <h3 key={index} className="official-article">{block.text}</h3>
        case 'heading':
          return <div key={index} className="official-heading">
            {(block.lines as string[] ?? []).filter(Boolean).map((line, i) => <div key={i}>{line}</div>)}
          </div>
        case 'paragraph':
          return <p key={index} className="official-paragraph">{block.text}</p>
        case 'bullet':
          return <p key={index} className="official-bullet">• {block.text}</p>
        case 'table':
          return <table key={index} className="official-table">
            {block.caption && <caption>{block.caption}</caption>}
            <tbody>
              {(block.rows ?? []).map(([label, value], i) => (
                <tr key={i}><th>{label}</th><td>{value}</td></tr>
              ))}
            </tbody>
          </table>
        case 'closing':
          return <p key={index} className="official-closing">{block.text}</p>
        case 'signature':
          return <div key={index} className="official-signature">
            {block.label && <b>{block.label}</b>}
            {(block.lines as DocumentSignatory[] ?? []).map((entry, i) =>
              <div key={i} className="official-signatory">
                {entry.rule !== false && <div className="official-rule"/>}
                <b>{entry.name}</b>
                {entry.position && <span>{entry.position}</span>}
                {entry.email && <span>{entry.email}</span>}
              </div>,
            )}
          </div>
        case 'signatureField':
          return <p key={index} className="official-paragraph">{block.text}</p>
        case 'pageBreak':
          return <hr key={index} className="official-pagebreak"/>
        case 'spacer':
          return <div key={index} style={{ height: 16 }}/>
        default:
          return null
      }
    })}
  </div>
}
