import React, { useState, useMemo } from 'react';
import type { PatientProfile } from '../types';
import { KeyIcon } from './icons/KeyIcon';
import { UserIcon } from './icons/UserIcon';
import { DocumentTextIcon } from './icons/DocumentTextIcon';

interface VerificationDetails {
  method: 'id' | 'dob';
  value: string;
}

interface LoginStepProps {
  patientProfile: PatientProfile;
  onLogin: (details: VerificationDetails) => Promise<void>;
  onCancel: () => void;
}

export const LoginStep: React.FC<LoginStepProps> = ({ patientProfile, onLogin, onCancel }) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const isDobAvailable = useMemo(() => patientProfile.dob && patientProfile.dob !== '-', [patientProfile.dob]);
  const [verificationMethod, setVerificationMethod] = useState<'id' | 'dob'>(isDobAvailable ? 'dob' : 'id');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim()) {
        setError('This field is required.');
        return;
    }
    setError(null);
    setIsLoggingIn(true);
    try {
      await onLogin({ method: verificationMethod, value: passwordInput });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoggingIn(false);
    }
  };
  
  const passwordLabel = verificationMethod === 'dob' ? 'Date of Birth' : 'Patient ID';
  const passwordPlaceholder = verificationMethod === 'dob' ? 'YYYY-MM-DD' : 'Enter your Patient ID';
  const passwordAutoComplete = verificationMethod === 'dob' ? 'bday' : 'off';

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden max-w-lg mx-auto animate-fade-in">
      <div className="p-8 sm:p-10">
        <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">
          Patient Verification
        </h2>
        <p className="mt-3 text-center text-base text-slate-600">
          To protect your privacy, please verify your identity.
        </p>
        
        <div className="mt-8 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-3">
                <UserIcon className="h-5 w-5 text-slate-500" />
                <span className="font-medium text-slate-700">{patientProfile.name}</span>
            </div>
             <div className="flex items-center gap-3">
                <DocumentTextIcon className="h-5 w-5 text-slate-500" />
                <span className="text-sm text-slate-600">ID: {patientProfile.id}</span>
            </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {isDobAvailable && (
             <fieldset>
                <legend className="block text-sm font-medium leading-6 text-slate-900 mb-2">Verify using</legend>
                <div className="flex items-center gap-x-6">
                    <div className="flex items-center gap-x-2">
                        <input
                            id="verify-dob"
                            name="verification-method"
                            type="radio"
                            checked={verificationMethod === 'dob'}
                            onChange={() => setVerificationMethod('dob')}
                            className="h-4 w-4 border-slate-300 text-blue-600 focus:ring-blue-600"
                        />
                        <label htmlFor="verify-dob" className="block text-sm font-medium leading-6 text-slate-900">
                            Date of Birth
                        </label>
                    </div>
                    <div className="flex items-center gap-x-2">
                         <input
                            id="verify-id"
                            name="verification-method"
                            type="radio"
                            checked={verificationMethod === 'id'}
                            onChange={() => setVerificationMethod('id')}
                            className="h-4 w-4 border-slate-300 text-blue-600 focus:ring-blue-600"
                        />
                        <label htmlFor="verify-id" className="block text-sm font-medium leading-6 text-slate-900">
                            Patient ID
                        </label>
                    </div>
                </div>
            </fieldset>
          )}

          <div>
            <label htmlFor="password" className="block text-sm font-medium leading-6 text-slate-900">
              {passwordLabel}
            </label>
            <div className="relative mt-2">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <KeyIcon className="h-5 w-5 text-slate-400" aria-hidden="true" />
              </div>
              <input
                id="password"
                name="password"
                type="text"
                autoComplete={passwordAutoComplete}
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={passwordPlaceholder}
                className="block w-full rounded-md border-0 py-2.5 pl-10 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-blue-600 sm:text-sm sm:leading-6"
                aria-describedby="password-error"
              />
            </div>
            {error && <p id="password-error" className="mt-2 text-sm text-red-600">{error}</p>}
          </div>
          
          <div className="flex items-center justify-between gap-4 pt-2">
             <button
                type="button"
                onClick={onCancel}
                className="w-full inline-flex items-center justify-center rounded-lg bg-white px-4 py-3 text-base font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
            >
                Cancel
            </button>
            <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-3 text-base font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-wait"
            >
                {isLoggingIn ? 'Verifying...' : 'Access Dashboard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
