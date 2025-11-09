import React, { useState } from 'react';
import { KeyIcon } from './icons/KeyIcon';
import { XMarkIcon } from './icons/XMarkIcon';

interface ApiKeyModalProps {
  onSave: (apiKey: string) => void;
  onClose: () => void;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ onSave, onClose }) => {
  const [apiKeyInput, setApiKeyInput] = useState('');

  const handleSave = () => {
    if (apiKeyInput.trim()) {
      onSave(apiKeyInput.trim());
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-60 z-50 flex items-center justify-center p-4" 
      aria-labelledby="api-key-modal-title"
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex justify-between items-start">
            <h2 id="api-key-modal-title" className="text-2xl font-bold text-slate-800">
              Enter Your Gemini API Key
            </h2>
            <button 
              onClick={onClose}
              className="p-1 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close modal"
            >
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            To use this application, you need a free Gemini API key from Google AI Studio.
          </p>
          
          <div className="mt-6">
            <label htmlFor="api-key-input" className="block text-sm font-medium leading-6 text-slate-900">
              API Key
            </label>
            <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <KeyIcon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                </div>
                <input
                    id="api-key-input"
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Enter your API key here"
                    className="block w-full rounded-md border-0 py-2.5 pl-10 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-blue-600 sm:text-sm"
                />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Your key is stored in session storage and is only used to communicate with the Gemini API.
            Don't have a key? {' '}
            <a 
              href="https://ai.google.dev" 
              target="_blank" 
              rel="noopener noreferrer"
              className="font-medium text-blue-600 hover:underline"
            >
                Get one from Google AI Studio.
            </a>
          </p>
        </div>

        <div className="bg-slate-50 px-6 py-4 flex justify-end gap-3 rounded-b-2xl">
            <button
                type="button"
                onClick={onClose}
                className="rounded-md bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
            >
                Cancel
            </button>
            <button
                type="button"
                onClick={handleSave}
                disabled={!apiKeyInput.trim()}
                className="rounded-md bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
            >
                Save Key
            </button>
        </div>
      </div>
    </div>
  );
};
