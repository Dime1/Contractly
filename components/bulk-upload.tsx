'use client';

import { useState, useRef, useCallback } from 'react';
import { Upload, File as FileIcon, X, CheckCircle, AlertCircle, Edit2, ChevronDown, ArrowRight, Loader } from 'lucide-react';

interface ExtractedField {
  label: string;
  value: string;
  confidence: 'high' | 'medium' | 'low';
  editable: boolean;
}

interface ProcessedFile {
  id: string;
  filename: string;
  size: string;
  status: 'processing' | 'extracted' | 'error' | 'confirmed';
  fields: ExtractedField[];
  expanded: boolean;
}

const confidenceConfig = {
  high: { color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', label: 'High confidence', bar: 'bg-emerald-500', width: '90%' },
  medium: { color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', label: 'Medium confidence', bar: 'bg-amber-500', width: '60%' },
  low: { color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200', label: 'Low confidence — review needed', bar: 'bg-red-400', width: '30%' },
};

const mockExtractedData: ExtractedField[][] = [
  [
    { label: 'Contract Type', value: 'Master Service Agreement', confidence: 'high', editable: false },
    { label: 'Effective Date', value: '01 March 2023', confidence: 'high', editable: true },
    { label: 'End Date', value: '28 February 2026', confidence: 'high', editable: true },
    { label: 'Party 1 (Client)', value: 'Acme Corp Ltd', confidence: 'high', editable: true },
    { label: 'Party 2 (Supplier)', value: 'TechServices International', confidence: 'high', editable: true },
    { label: 'Contract Value', value: '£180,000 per annum', confidence: 'medium', editable: true },
    { label: 'Notice Period', value: '60 days', confidence: 'high', editable: true },
    { label: 'Renewal Type', value: 'Manual', confidence: 'medium', editable: true },
    { label: 'Governing Law', value: 'England and Wales', confidence: 'high', editable: false },
  ],
  [
    { label: 'Contract Type', value: 'Non-Disclosure Agreement', confidence: 'high', editable: false },
    { label: 'Effective Date', value: '15 January 2024', confidence: 'high', editable: true },
    { label: 'End Date', value: 'Unknown — could not extract', confidence: 'low', editable: true },
    { label: 'Party 1', value: 'Acme Corp Ltd', confidence: 'high', editable: true },
    { label: 'Party 2', value: 'Nexus Innovations Ltd', confidence: 'medium', editable: true },
    { label: 'Contract Value', value: 'N/A (Non-commercial)', confidence: 'high', editable: false },
    { label: 'Notice Period', value: '30 days', confidence: 'medium', editable: true },
    { label: 'Governing Law', value: 'England and Wales', confidence: 'high', editable: false },
  ],
  [
    { label: 'Contract Type', value: 'Commercial Lease', confidence: 'high', editable: false },
    { label: 'Effective Date', value: '01 April 2022', confidence: 'high', editable: true },
    { label: 'End Date', value: '31 March 2027', confidence: 'high', editable: true },
    { label: 'Landlord', value: 'Property Holdings Ltd', confidence: 'high', editable: true },
    { label: 'Tenant', value: 'Acme Corp Ltd', confidence: 'high', editable: true },
    { label: 'Annual Rent', value: '£42,000', confidence: 'high', editable: true },
    { label: 'Notice Period', value: '6 months', confidence: 'high', editable: true },
    { label: 'Rent Review', value: 'Annual — RPI-linked', confidence: 'medium', editable: true },
  ],
];

export function BulkUpload() {
  const [isDragOver, setIsDragOver] = useState(false);
  const [files, setFiles] = useState<ProcessedFile[]>([]);
  const [editingField, setEditingField] = useState<{ fileId: string; fieldIdx: number } | null>(null);
  const [editValue, setEditValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const processFiles = useCallback((fileList: File[]) => {
    const newFiles: ProcessedFile[] = fileList.map((f, idx) => ({
      id: `f${Date.now()}-${idx}`,
      filename: f.name,
      size: f.size > 1024 * 1024 ? `${(f.size / (1024 * 1024)).toFixed(1)} MB` : `${(f.size / 1024).toFixed(0)} KB`,
      status: 'processing',
      fields: [],
      expanded: true,
    }));
    setFiles(prev => [...prev, ...newFiles]);

    // Simulate AI extraction
    newFiles.forEach((file, idx) => {
      setTimeout(() => {
        setFiles(prev => prev.map(f => f.id === file.id ? {
          ...f,
          status: 'extracted',
          fields: mockExtractedData[idx % mockExtractedData.length],
        } : f));
      }, 1500 + idx * 800);
    });
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const droppedFiles = Array.from(e.dataTransfer.files).filter(f =>
      f.type === 'application/pdf' || f.name.endsWith('.docx') || f.name.endsWith('.doc')
    );
    if (droppedFiles.length) processFiles(droppedFiles);
  }, [processFiles]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) processFiles(Array.from(e.target.files));
  };

  const removeFile = (id: string) => setFiles(prev => prev.filter(f => f.id !== id));
  const toggleExpanded = (id: string) => setFiles(prev => prev.map(f => f.id === id ? { ...f, expanded: !f.expanded } : f));
  const confirmFile = (id: string) => setFiles(prev => prev.map(f => f.id === id ? { ...f, status: 'confirmed' } : f));

  const startEdit = (fileId: string, fieldIdx: number, currentValue: string) => {
    setEditingField({ fileId, fieldIdx });
    setEditValue(currentValue);
  };

  const saveEdit = () => {
    if (!editingField) return;
    setFiles(prev => prev.map(f => f.id === editingField.fileId ? {
      ...f,
      fields: f.fields.map((field, idx) => idx === editingField.fieldIdx ? { ...field, value: editValue, confidence: 'high' } : field),
    } : f));
    setEditingField(null);
  };

  const extractedCount = files.filter(f => f.status === 'extracted').length;
  const confirmedCount = files.filter(f => f.status === 'confirmed').length;
  const processingCount = files.filter(f => f.status === 'processing').length;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div>
        <h2 className="text-gray-900" style={{ fontSize: '20px', fontWeight: 700 }}>Bulk Import Contracts</h2>
        <p className="text-gray-500 mt-0.5" style={{ fontSize: '13.5px' }}>Upload existing contracts and let AI extract key information automatically. Review and confirm before importing.</p>
      </div>

      {/* Progress summary */}
      {files.length > 0 && (
        <div className="flex items-center gap-4 p-4 bg-white rounded-xl border border-gray-200" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div className="flex items-center gap-2">
            <Loader className={`w-4 h-4 text-indigo-500 ${processingCount > 0 ? 'animate-spin' : 'hidden'}`} />
            <span className="text-gray-700" style={{ fontSize: '13.5px' }}><strong>{files.length}</strong> file{files.length !== 1 ? 's' : ''} uploaded</span>
          </div>
          <span className="text-gray-200">·</span>
          <span className="text-indigo-600" style={{ fontSize: '13px' }}><strong>{extractedCount}</strong> extracted</span>
          <span className="text-gray-200">·</span>
          <span className="text-emerald-600" style={{ fontSize: '13px' }}><strong>{confirmedCount}</strong> confirmed</span>
          {confirmedCount > 0 && (
            <button className="ml-auto flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white transition-colors" style={{ backgroundColor: '#059669', fontSize: '13px', fontWeight: 500 }}>
              <CheckCircle className="w-4 h-4" />
              Import {confirmedCount} contract{confirmedCount !== 1 ? 's' : ''}
            </button>
          )}
        </div>
      )}

      {/* Drop zone */}
      <div
        className={`relative border-2 border-dashed rounded-xl p-10 text-center transition-all cursor-pointer ${
          isDragOver ? 'border-indigo-400 bg-indigo-50' : 'border-gray-300 bg-gray-50 hover:border-indigo-300 hover:bg-indigo-50/30'
        }`}
        onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx"
          className="hidden"
          onChange={handleFileInput}
        />
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 transition-colors ${isDragOver ? 'bg-indigo-600' : 'bg-white border border-gray-200'}`}>
          <Upload className={`w-7 h-7 ${isDragOver ? 'text-white' : 'text-gray-400'}`} />
        </div>
        <p className="text-gray-700 mb-1" style={{ fontSize: '15px', fontWeight: 600 }}>
          {isDragOver ? 'Drop files here' : 'Drag and drop contracts here'}
        </p>
        <p className="text-gray-400 mb-4" style={{ fontSize: '13px' }}>or click to browse your files</p>
        <div className="flex items-center justify-center gap-2">
          {['PDF', 'DOCX', 'DOC'].map(type => (
            <span key={type} className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-500" style={{ fontSize: '11.5px', fontWeight: 600 }}>{type}</span>
          ))}
          <span className="text-gray-400" style={{ fontSize: '12px' }}>· Up to 10 files · 50 MB max each</span>
        </div>
      </div>

      {/* Add demo files button */}
      {files.length === 0 && (
        <div className="text-center">
          <button
            onClick={() => processFiles([
              new File([''], 'MSA_TechServices_2023.pdf', { type: 'application/pdf' }),
              new File([''], 'NDA_NexusInnovations.pdf', { type: 'application/pdf' }),
              new File([''], 'Lease_OfficeHQ_2022.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
            ])}
            className="text-indigo-600 hover:text-indigo-700 transition-colors"
            style={{ fontSize: '13.5px', fontWeight: 500 }}
          >
            Load example files to see how it works →
          </button>
        </div>
      )}

      {/* File list with extraction results */}
      <div className="space-y-4">
        {files.map(file => (
          <div key={file.id} className="bg-white rounded-xl border border-gray-200" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            {/* File header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
                <FileIcon className="w-4.5 h-4.5 text-indigo-500" style={{ width: '18px', height: '18px' }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-gray-900 truncate" style={{ fontSize: '13.5px', fontWeight: 500 }}>{file.filename}</span>
                  {file.status === 'processing' && (
                    <span className="flex items-center gap-1 text-indigo-600" style={{ fontSize: '11.5px' }}>
                      <Loader className="w-3 h-3 animate-spin" />
                      Extracting...
                    </span>
                  )}
                  {file.status === 'extracted' && (
                    <span className="flex items-center gap-1 text-amber-600" style={{ fontSize: '11.5px' }}>
                      <AlertCircle className="w-3 h-3" />
                      Review required
                    </span>
                  )}
                  {file.status === 'confirmed' && (
                    <span className="flex items-center gap-1 text-emerald-600" style={{ fontSize: '11.5px' }}>
                      <CheckCircle className="w-3 h-3" />
                      Confirmed
                    </span>
                  )}
                </div>
                <span className="text-gray-400" style={{ fontSize: '11.5px' }}>{file.size}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {file.status === 'extracted' && (
                  <button
                    onClick={() => confirmFile(file.id)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white transition-colors"
                    style={{ backgroundColor: '#059669', fontSize: '12px', fontWeight: 500 }}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    Confirm & Import
                  </button>
                )}
                {file.fields.length > 0 && (
                  <button onClick={() => toggleExpanded(file.id)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                    <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${file.expanded ? 'rotate-180' : ''}`} />
                  </button>
                )}
                <button onClick={() => removeFile(file.id)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                  <X className="w-4 h-4 text-gray-400" />
                </button>
              </div>
            </div>

            {/* Processing bar */}
            {file.status === 'processing' && (
              <div className="px-4 py-3">
                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full animate-pulse" style={{ width: '60%' }}></div>
                </div>
                <p className="text-gray-400 mt-1.5" style={{ fontSize: '11.5px' }}>AI is reading and extracting contract data...</p>
              </div>
            )}

            {/* Extracted fields */}
            {file.expanded && file.fields.length > 0 && (
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-gray-600" style={{ fontSize: '12.5px', fontWeight: 600 }}>AI-Extracted Fields</p>
                  <p className="text-gray-400" style={{ fontSize: '11.5px' }}>Click fields to edit · Review low-confidence extractions</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {file.fields.map((field, fieldIdx) => {
                    const cfg = confidenceConfig[field.confidence];
                    const isEditing = editingField?.fileId === file.id && editingField?.fieldIdx === fieldIdx;

                    return (
                      <div key={fieldIdx} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-gray-500" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{field.label}</label>
                          <div className="flex items-center gap-1">
                            <div className="w-12 h-1 rounded-full bg-gray-100 overflow-hidden">
                              <div className={`h-full rounded-full ${cfg.bar}`} style={{ width: cfg.width }}></div>
                            </div>
                            <span className={`${cfg.color}`} style={{ fontSize: '10.5px' }}>{field.confidence}</span>
                          </div>
                        </div>
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              autoFocus
                              value={editValue}
                              onChange={e => setEditValue(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && saveEdit()}
                              className="flex-1 px-2 py-1 border border-indigo-400 rounded outline-none ring-2 ring-indigo-200"
                              style={{ fontSize: '13px' }}
                            />
                            <button onClick={saveEdit} className="px-2 py-1 rounded bg-indigo-600 text-white" style={{ fontSize: '12px' }}>Save</button>
                            <button onClick={() => setEditingField(null)} className="px-2 py-1 rounded border border-gray-200 text-gray-500" style={{ fontSize: '12px' }}>Cancel</button>
                          </div>
                        ) : (
                          <div
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${cfg.border} ${cfg.bg} group cursor-pointer`}
                            onClick={() => field.editable && !isEditing && startEdit(file.id, fieldIdx, field.value)}
                          >
                            <span className="text-gray-800 flex-1" style={{ fontSize: '13px' }}>{field.value}</span>
                            {field.editable && (
                              <Edit2 className="w-3 h-3 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Low confidence warning */}
                {file.fields.some(f => f.confidence === 'low') && (
                  <div className="mt-3 flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200">
                    <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    <p className="text-red-700" style={{ fontSize: '12.5px' }}>Some fields have low confidence — please review and correct before importing.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
