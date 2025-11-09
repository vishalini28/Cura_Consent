import React, { useState, useCallback, useRef } from 'react';
import { UploadIcon } from './icons/UploadIcon';
import { FileIcon } from './icons/FileIcon';
import { ImageIcon } from './icons/ImageIcon';

interface UploadStepProps {
  onExtract: (file: File) => void;
}

const ACCEPTED_FILE_TYPES = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'application/pdf': ['.pdf'],
};

export const UploadStep: React.FC<UploadStepProps> = ({ onExtract }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback((files: FileList | null) => {
    if (files && files.length > 0) {
      const file = files[0];
      if (ACCEPTED_FILE_TYPES[file.type as keyof typeof ACCEPTED_FILE_TYPES]) {
        setSelectedFile(file);
        setError(null);
      } else {
        setError('Unsupported file type. Please upload a PDF, JPG, or PNG file.');
        setSelectedFile(null);
      }
    }
  }, []);

  const onDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFileChange(e.dataTransfer.files);
  }, [handleFileChange]);

  const onFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileChange(e.target.files);
  }, [handleFileChange]);

  const triggerFileSelect = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleExtractClick = () => {
    if (selectedFile) {
      onExtract(selectedFile);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
      <div className="p-8 sm:p-10">
        <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">
          Upload Your Prescription
        </h2>
        <p className="mt-3 text-center text-base text-slate-600 max-w-2xl mx-auto">
          CuraConsent is an intelligent, AI-driven web application designed to empower patients by demystifying complex medical prescriptions. Upload a PDF or image of your prescription, and our AI will not only provide a simplified summary but also verify each medication against the Drug Bank database, offering crucial context like clinical descriptions and common side effects.
        </p>
        
        <div 
          className={`mt-8 border-2 border-dashed rounded-xl p-8 text-center transition-colors duration-200 ${isDragging ? 'border-teal-500 bg-teal-50' : 'border-slate-300 hover:border-teal-400'}`}
          onDragEnter={onDragEnter}
          onDragLeave={onDragLeave}
          onDragOver={onDragOver}
          onDrop={onDrop}
        >
          <UploadIcon className="mx-auto h-12 w-12 text-slate-400" />
          <p className="mt-4 text-sm font-semibold text-slate-900">
            <button type="button" onClick={triggerFileSelect} className="text-teal-600 hover:text-teal-700 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 rounded">
              Click to upload
            </button>
            {' '}or drag and drop
          </p>
          <p className="mt-1 text-xs text-slate-500">PDF, PNG, JPG, JPEG up to 10MB</p>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept={Object.keys(ACCEPTED_FILE_TYPES).join(',')}
            onChange={onFileSelect}
          />
        </div>

        {error && <p className="mt-4 text-sm text-red-600 text-center">{error}</p>}

        {selectedFile && (
          <div className="mt-6 flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="flex items-center space-x-3">
              {selectedFile.type.startsWith('image/') ? <ImageIcon className="h-6 w-6 text-slate-500"/> : <FileIcon className="h-6 w-6 text-slate-500"/>}
              <span className="text-sm font-medium text-slate-700 truncate">{selectedFile.name}</span>
            </div>
            <button onClick={() => setSelectedFile(null)} className="text-slate-500 hover:text-slate-700 text-sm font-medium">Remove</button>
          </div>
        )}
      </div>

      <div className="bg-slate-50 p-6">
        <button
          type="button"
          onClick={handleExtractClick}
          disabled={!selectedFile}
          className="w-full inline-flex items-center justify-center rounded-lg bg-teal-600 px-4 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Extract Text
        </button>
      </div>
    </div>
  );
};