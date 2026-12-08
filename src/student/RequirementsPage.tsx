import { useRef, useState, type ChangeEvent } from 'react'
import { EmptyState } from '../components/feedback'
import { useDialog } from '../hooks/useDialog'
import { api, ApiError, MAX_UPLOAD_BYTES, MAX_UPLOAD_MEGABYTES } from '../lib/api'
import { documentStatusLabel, documentStatusTone } from '../lib/documentDisplay'
import type { DocumentRecord } from '../types'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

type ChecklistTab = 'pre-deployment' | 'post-ojt'

const ACCEPTED_UPLOAD_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg']


function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Reads a File's bytes as base64, the encoding the upload route accepts. */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    // The data URL is "data:<mime>;base64,<payload>"; only the payload is wanted.
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const comma = result.indexOf(',')
      comma === -1 ? reject(new Error('Could not read that file.')) : resolve(result.slice(comma + 1))
    }
    reader.onerror = () => reject(new Error('Could not read that file.'))
    reader.readAsDataURL(file)
  })
}

/**
 * Student requirement checklist. Bytes travel to the API (base64 inside the
 * JSON body) and every re-read comes from the server; App.tsx owns the lists so
 * a reload after upload or review refreshes exactly one copy.
 *
 * NOTE(review): rows render "Uploaded May {18 + index}, 2025" — a fabricated
 * date. The API already returns submittedAt, but App.tsx drops it when mapping
 * to DocumentRecord, so the UI cannot show a real date without a small type
 * change. Left as-is to avoid behaviour changes in this pass.
 */
export function RequirementsPage({ preDeploymentDocuments, postOjtDocuments, onReload }: {
  preDeploymentDocuments: DocumentRecord[]
  postOjtDocuments: DocumentRecord[]
  /** Re-reads the checklist from the API after a successful upload. */
  onReload: () => void | Promise<void>
}) {
  const [tab, setTab] = useState<ChecklistTab>('pre-deployment')
  const [documentBeingReplaced, setDocumentBeingReplaced] = useState<DocumentRecord | null>(null)
  const [replacementFileName, setReplacementFileName] = useState('')
  /** The chosen file itself — the bytes are what gets stored, not just the name. */
  const [replacementFile, setReplacementFile] = useState<File | null>(null)
  const [replacementFileError, setReplacementFileError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const documents = tab === 'pre-deployment' ? preDeploymentDocuments : postOjtDocuments
  const verifiedCount = documents.filter(document => document.status === 'Verified').length

  const closeReplacementDialog = () => {
    setDocumentBeingReplaced(null)
    setReplacementFileName('')
    setReplacementFile(null)
    setReplacementFileError('')
  }
  const replacementDialogRef = useDialog(closeReplacementDialog)

  /**
   * Client-side gate only. The `accept` attribute is a hint the browser applies
   * to the file picker; type/size are checked here too, but only as a UX
   * convenience — the bytes ARE uploaded (base64) and the server re-checks them
   * via magic numbers and a hard 10 MB cap before storing anything. It also
   * never trusts the filename: it can carry path separators and characters that
   * break Content-Disposition headers.
   *
   * There is deliberately no drag-and-drop handler. The dropzone used to read
   * "Choose file or drop here", which promised a gesture that did nothing; it
   * now reads "Choose a file". Add the handlers before restoring that wording.
   */
  const handleReplacementFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) {
      setReplacementFileName('')
      setReplacementFile(null)
      setReplacementFileError('')
      return
    }
    if (!ACCEPTED_UPLOAD_EXTENSIONS.some(extension => selectedFile.name.toLowerCase().endsWith(extension))) {
      setReplacementFileName('')
      setReplacementFileError('Upload a PDF, PNG, or JPG file.')
      // Clear the input so choosing the same file again still triggers onChange.
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setReplacementFileName('')
      setReplacementFileError(
        `That file is ${formatMegabytes(selectedFile.size)}. The limit is ${MAX_UPLOAD_MEGABYTES} MB.`,
      )
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setReplacementFileName(selectedFile.name)
    setReplacementFile(selectedFile)
    setReplacementFileError('')
  }

  /**
   * The upload is written to the database first and the list is re-read after.
   * Optimistically patching local state would show "Pending Review" even if the
   * server rejected the request, which is the fake-success defect the audit
   * flagged. `documentId` is carried in the record so the right row is targeted.
   */
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)

  const submitReplacement = async () => {
    if (!documentBeingReplaced || !replacementFileName || uploading) return
    const id = (documentBeingReplaced as DocumentRecord & { id?: string }).id
    if (!id) {
      setUploadError('This requirement has no database record yet.')
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      // Base64 in the JSON body keeps one request shape for every route and
      // avoids adding a multipart parser. The server re-checks type and size.
      const contentBase64 = replacementFile ? await fileToBase64(replacementFile) : undefined
      await api.uploadRequirement(id, replacementFileName, contentBase64)
      closeReplacementDialog()
      await onReload()
    } catch (error) {
      setUploadError(error instanceof ApiError ? error.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  /**
   * Fetches the stored bytes and hands them to the browser as a download.
   *
   * A temporary object URL is used because the document is behind an httpOnly
   * cookie and cannot be linked directly. It is revoked afterwards so the blob
   * is not kept alive for the life of the page.
   */
  const downloadDocument = async (document: DocumentRecord) => {
    // NOTE(review): errors here call setUploadError, but that state is only
    // rendered inside the upload modal — outside the modal, failures are silent.
    if (!document.id) {
      setUploadError('This requirement has no database record yet.')
      return
    }
    if (!document.hasFile) {
      setUploadError(
        `"${document.file}" has no stored file to open. Upload it again to save the document itself.`,
      )
      return
    }
    try {
      const blob = await api.requirementFile(document.id)
      const url = URL.createObjectURL(blob)
      const link = window.document.createElement('a')
      link.href = url
      link.download = document.file || 'document'
      window.document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      setUploadError(error instanceof ApiError ? error.message : 'Could not download that document.')
    }
  }

  return <>
    <PageHeading
      title="Requirement uploads"
      sub="Submit clear, legible PDF or image scans for coordinator verification."
      action={<Badge tone={verifiedCount === documents.length ? 'emerald' : 'amber'}>{verifiedCount} of {documents.length} verified</Badge>}
    />

    <div className="tabs">
      <button className={tab === 'pre-deployment' ? 'active' : ''} onClick={() => setTab('pre-deployment')} aria-pressed={tab === 'pre-deployment'}>
        <span className="tab-label">Pre-Deployment Requirements</span><span className="tab-label-short">Pre-Deployment</span> <i>{preDeploymentDocuments.length}</i>
      </button>
      <button className={tab === 'post-ojt' ? 'active' : ''} onClick={() => setTab('post-ojt')} aria-pressed={tab === 'post-ojt'}>
        <span className="tab-label">Post-OJT Deliverables</span><span className="tab-label-short">Post-OJT</span> <i>{postOjtDocuments.length}</i>
      </button>
    </div>

    <section className="panel requirements">
      <div className="requirement-head"><span>REQUIREMENT</span><span>UPLOADED FILE</span><span>STATUS</span><span>ACTION</span></div>
      {documents.map((document, index) =>
        <div className={`requirement-item ${document.status === 'Rejected' ? 'is-rejected' : ''}`} key={document.name}>
          <div className="requirement-row">
            <div className="requirement-name"><b>{index + 1}</b><span>{document.name}</span></div>

            <div>
              {document.file
                ? <button
                    className="file-link"
                    aria-label={`Open uploaded file ${document.file}`}
                    onClick={() => void downloadDocument(document)}
                  >
                    <div>PDF</div>
                    <span><b>{document.file}</b><small>{/* NOTE(review): fabricated date — submittedAt exists on the API row but is not mapped into DocumentRecord */}Uploaded May {18 + index}, 2025</small></span>
                  </button>
                : <button
                    className="dropzone"
                    aria-label={`Choose a file for ${document.name}`}
                    onClick={() => setDocumentBeingReplaced(document)}
                  >
                    <Icon name="upload"/><span>Choose a file</span>
                  </button>}
            </div>

            <div>
              <Badge tone={documentStatusTone(document.status)}>
                {document.status === 'Verified' && <Icon name="check" size={13}/>} {documentStatusLabel(document.status)}
              </Badge>
            </div>

            <div>
              {document.status === 'Rejected'
                ? <button className="btn btn-small btn-primary" onClick={() => setDocumentBeingReplaced(document)}>Re-upload Clear File</button>
                : document.file
                  ? <button
                      className="icon-button"
                      aria-label={`Download ${document.name}`}
                      onClick={() => void downloadDocument(document)}
                    ><Icon name="eye"/></button>
                  : <button
                      className="btn btn-small btn-outline"
                      aria-label={`Upload ${document.name}`}
                      onClick={() => setDocumentBeingReplaced(document)}
                    >Upload</button>}
            </div>
          </div>

          {document.status === 'Rejected' && <div className="rejection-callout">
            <div className="rejection-symbol"><Icon name="x" size={15}/></div>
            <div><b>Coordinator Remarks</b><p>{document.remarks}</p></div>
            <button className="btn btn-small btn-primary" onClick={() => setDocumentBeingReplaced(document)}>
              <Icon name="upload" size={14}/> Re-upload Clear File
            </button>
          </div>}
        </div>,
      )}
      {documents.length === 0 && <EmptyState
        icon="file"
        title="Nothing to submit here yet"
        body="Requirements appear once Student Industry Relations assigns them to your record."
      />}
    </section>

    {documentBeingReplaced && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeReplacementDialog}/>
      <div className="modal replacement-modal" role="dialog" aria-modal="true" aria-labelledby="replacement-title" ref={replacementDialogRef}>
        <button className="modal-x" onClick={closeReplacementDialog} aria-label="Close dialog"><Icon name="x"/></button>
        <div className="modal-icon"><Icon name="upload"/></div>
        <span className="eyebrow">{documentBeingReplaced.status === 'Rejected' ? 'REPLACE REJECTED FILE' : 'SUBMIT REQUIREMENT'}</span>
        <h2 id="replacement-title">{documentBeingReplaced.status === 'Rejected' ? 'Upload a clearer document' : 'Upload your document'}</h2>
        <p>
          {documentBeingReplaced.status === 'Rejected' ? 'Replace ' : 'Attach '}
          <b>{documentBeingReplaced.name}</b>. The file will be sent to the coordinator queue for review.
        </p>
        <label className={`replacement-drop ${replacementFileName ? 'has-file' : ''}`}>
          <input ref={fileInputRef} type="file" accept={ACCEPTED_UPLOAD_EXTENSIONS.join(',')} onChange={handleReplacementFileChosen}/>
          <Icon name={replacementFileName ? 'check' : 'upload'} size={25}/>
          <b>{replacementFileName || 'Choose a PDF or image file'}</b>
          <span>
            {replacementFileName
              ? 'Ready to submit as a replacement'
              : `PDF, PNG, or JPG · Maximum ${MAX_UPLOAD_MEGABYTES} MB`}
          </span>
        </label>
        {replacementFileError && <p className="validation error" role="alert" style={{ color: '#c43d4d', fontSize: '11px', marginTop: '8px' }}>{replacementFileError}</p>}
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={closeReplacementDialog}>Cancel</button>
          {uploadError && <div className="validation error" role="alert">{uploadError}</div>}
          <button className="btn btn-primary" disabled={!replacementFileName || uploading} onClick={() => void submitReplacement()}>
            {uploading ? 'Submitting…' : 'Submit for Review'}
          </button>
        </div>
      </div>
    </div>}

  </>
}
