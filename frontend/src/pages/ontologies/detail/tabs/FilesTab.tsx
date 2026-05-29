import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useDropzone } from 'react-dropzone'
import { useTranslation } from 'react-i18next'
import { ontologyApi } from '@/api/ontologies'
import { apiClient } from '@/api/client'
import { Trash2, Upload } from 'lucide-react'

export default function FilesTab({ ontologyId }: { ontologyId: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [uploadState, setUploadState] = useState<{ filename: string; current: number; total: number; pct: number } | null>(null)

  const { data: files = [], isLoading } = useQuery({
    queryKey: ['files', ontologyId],
    queryFn: () => ontologyApi.listFiles(ontologyId) as any,
  })

  const deleteMut = useMutation({
    mutationFn: (fid: string) => ontologyApi.deleteFile(ontologyId, fid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['files', ontologyId] }),
  })

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const total = acceptedFiles.length
    for (let i = 0; i < total; i++) {
      const file = acceptedFiles[i]
      setUploadState({ filename: file.name, current: i + 1, total, pct: 0 })
      const fd = new FormData()
      fd.append('file', file)
      try {
        await apiClient.post(`/ontologies/${ontologyId}/files`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt: any) => {
            const pct = evt.total ? Math.round((evt.loaded / evt.total) * 100) : 0
            setUploadState(prev => prev ? { ...prev, pct } : null)
          },
        } as any)
      } catch (e) {
        console.error('Upload failed:', file.name, e)
      }
    }
    setUploadState(null)
    qc.invalidateQueries({ queryKey: ['files', ontologyId] })
  }, [ontologyId, qc])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'text/csv': ['.csv'],
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'text/markdown': ['.md'],
      'text/plain': ['.txt'],
    },
    multiple: true,
  })

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  return (
    <div className="space-y-4">
      <div {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
          uploadState ? 'border-accent bg-border-subtle cursor-default' :
          isDragActive ? 'border-accent bg-border-subtle' : 'border-border hover:border-text-4'
        }`}>
        <input {...getInputProps()} disabled={!!uploadState} />
        <Upload className="mx-auto mb-2 text-text-4" size={32} />
        {uploadState ? (
          <div className="space-y-2">
            <p className="text-sm text-text-2 font-medium">
              {t('files.uploading', { current: uploadState.current, total: uploadState.total })}
            </p>
            <p className="text-xs text-text-4 truncate max-w-xs mx-auto" title={uploadState.filename}>
              {uploadState.filename}
            </p>
            <div className="w-full max-w-xs mx-auto bg-border rounded-full h-1.5">
              <div
                className="h-1.5 rounded-full bg-accent transition-all duration-200"
                style={{ width: `${uploadState.pct}%` }}
              />
            </div>
            <p className="text-xs text-text-4">{uploadState.pct}%</p>
          </div>
        ) : (
          <>
            <p className="text-sm text-text-3">
              {isDragActive ? t('files.drop_release') : t('files.drag_hint')}
            </p>
            <p className="text-xs text-text-4 mt-1">{t('files.supported')}</p>
          </>
        )}
      </div>

      {isLoading ? <p className="text-text-4 text-sm">{t('common.loading')}</p> : (
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          {(files as any[]).length === 0 ? (
            <p className="text-center text-text-4 py-8 text-sm">{t('files.empty')}</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-border-subtle border-b">
                <tr>
                  {[t('files.col_name'), t('files.col_size'), t('files.col_type'), t('files.col_uploaded'), t('files.col_actions')].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-text-3 font-medium text-xs">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(files as any[]).map((f: any) => (
                  <tr key={f.id} className="border-b">
                    <td className="px-4 py-3">{f.filename}</td>
                    <td className="px-4 py-3 text-text-3">{formatSize(f.file_size)}</td>
                    <td className="px-4 py-3 text-text-3">{f.mime_type || '—'}</td>
                    <td className="px-4 py-3 text-text-3">{new Date(f.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => deleteMut.mutate(f.id)}
                        className="text-error hover:opacity-80">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
