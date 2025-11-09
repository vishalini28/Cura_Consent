import React from 'react';
import { StethoscopeIcon } from './icons/StethoscopeIcon';

export const Header: React.FC = () => {
  return (
    <header className="bg-white shadow-sm border-b border-slate-200">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-600 p-2 rounded-full">
              <StethoscopeIcon className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800">
              Cura<span className="text-blue-700">Consent</span>
            </h1>
          </div>
        </div>
      </div>
    </header>
  );
};
