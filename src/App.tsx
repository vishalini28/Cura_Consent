import React, { useState, useCallback, useEffect } from 'react';
import { UploadStep } from './components/UploadStep';
import { Dashboard } from './components/Dashboard';
import { LoginStep } from './components/LoginStep';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { Spinner } from './components/Spinner';
import { extractTextFromDocument, analyzeMedicalText } from './services/geminiService';
import { getActivePatientKey, setActivePatientKey, savePrescription, getPatientHistory, clearActivePatientKey, updatePrescription } from './services/storageService';
import type { PatientProfile, Prescription, AnalysisResult } from './types';

interface VerificationDetails {
  method: 'id' | 'dob';
  value: string;
}

const IS_API_KEY_SET = !!process.env.API_KEY;

const App: React.FC = () => {
  const [view, setView] = useState<'loading' | 'upload' | 'login' | 'dashboard'>('loading');
  const [activePatientKey, setActivePatientKeyState] = useState<string | null>(null);
  const [patientHistory, setPatientHistory] = useState<Prescription[] | null>(null);
  const [pendingAnalysis, setPendingAnalysis] = useState<AnalysisResult | null>(null);
  const [currentFile, setCurrentFile] = useState<File | null>(null);


  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!IS_API_KEY_SET) {
      setView('upload'); // Set a default view to prevent errors, the render will be overridden
      return;
    }
    const key = getActivePatientKey();
    if (key) {
      const history = getPatientHistory(key);
      if (history) {
        setActivePatientKeyState(key);
        setPatientHistory(history.sort((a, b) => new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime()));
        setView('dashboard');
      } else {
        setView('upload');
      }
    } else {
      setView('upload');
    }
  }, []);

  const handleAnalysis = useCallback(async (textToAnalyze: string, file: File) => {
    setIsAnalyzing(true);
    setError(null);
    try {
      const result = await analyzeMedicalText(textToAnalyze);

      // Step 1: Check for the absolute minimum requirement: a patient name.
      if (!result.patient_profile || !result.patient_profile.name || result.patient_profile.name.trim() === '-') {
          throw new Error("Could not identify the patient's name from the document. A name is required to proceed. Please try with a clearer document.");
      }

      const analysisResult: AnalysisResult = {
        ...result,
        original_text: textToAnalyze,
      };

      const hasUniqueId = result.patient_profile.id && result.patient_profile.id.trim() !== '-';

      // Step 2: If a unique ID is present, we proceed to verification to access persistent history.
      if (hasUniqueId) {
          setPendingAnalysis(analysisResult);
          setCurrentFile(file);
          setView('login');
      } else {
          // Step 3: If no unique ID is found, skip login and show a temporary, session-only dashboard.
          // This record will NOT be saved to localStorage.
          const sessionPrescription: Prescription = {
              id: Date.now(),
              fileName: file.name,
              uploadDate: new Date().toISOString(),
              analysis: analysisResult,
          };
          
          // This key is not stored in localStorage, so the session is transient.
          const sessionPatientKey = `session-view-for-${sessionPrescription.analysis.patient_profile.name.replace(/\s/g, "")}`;
          
          setActivePatientKeyState(sessionPatientKey);
          setPatientHistory([sessionPrescription]);
          
          setPendingAnalysis(null);
          setCurrentFile(null);
          
          setView('dashboard');
      }

    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during analysis.';
      setError(`Analysis failed: ${errorMessage}`);
    } finally {
      setIsAnalyzing(false);
      setIsLoading(false);
    }
  }, []);

  const handleExtraction = useCallback(async (file: File) => {
    setIsLoading(true);
    setError(null);
    try {
      const extractedText = await extractTextFromDocument(file);
      await handleAnalysis(extractedText, file);
    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during extraction.';
      setError(`Extraction failed: ${errorMessage}`);
      setIsLoading(false);
    }
  }, [handleAnalysis]);

  const handleLogin = useCallback(async ({ method, value }: VerificationDetails) => {
    if (!pendingAnalysis || !currentFile) {
        throw new Error("Session expired. Please start over.");
    }

    const { patient_profile } = pendingAnalysis;
    const correctPassword = method === 'dob' ? patient_profile.dob : patient_profile.id;

    if (value.trim() !== correctPassword) {
        throw new Error("The information provided does not match our records. Please try again.");
    }

    // Success
    const patientKey = `${patient_profile.name.toLowerCase().replace(/\s/g, '-')}-${patient_profile.id}`;

    const newPrescription: Prescription = {
        id: Date.now(),
        fileName: currentFile.name,
        uploadDate: new Date().toISOString(),
        analysis: pendingAnalysis,
        chatHistory: [],
    };

    savePrescription(patientKey, newPrescription);
    setActivePatientKey(patientKey);

    const history = getPatientHistory(patientKey);
    // Sort history to show latest first
    const sortedHistory = history ? history.sort((a, b) => new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime()) : [];

    setActivePatientKeyState(patientKey);
    setPatientHistory(sortedHistory);
    setPendingAnalysis(null);
    setCurrentFile(null);
    setView('dashboard');
  }, [pendingAnalysis, currentFile]);


  const handleReset = useCallback(() => {
    clearActivePatientKey();
    setActivePatientKeyState(null);
    setPatientHistory(null);
    setError(null);
    setIsLoading(false);
    setIsAnalyzing(false);
    setPendingAnalysis(null);
    setCurrentFile(null);
    setView('upload');
  }, []);

  const handleUpdatePrescription = useCallback((updatedPrescription: Prescription) => {
    if (activePatientKey) {
        // Update the state for immediate UI feedback
        setPatientHistory(prevHistory => {
            if (!prevHistory) return null;
            return prevHistory.map(p => p.id === updatedPrescription.id ? updatedPrescription : p);
        });
        
        // Persist the change to localStorage, but only for non-session views
        if (!activePatientKey.startsWith('session-view-for-')) {
            updatePrescription(activePatientKey, updatedPrescription);
        }
    }
  }, [activePatientKey]);

  const renderContent = () => {
    if (!IS_API_KEY_SET) {
      return (
        <div className="bg-white p-8 rounded-2xl shadow-lg border border-red-200 text-center max-w-lg mx-auto">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
            <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-red-700 mt-4">API Key Not Found</h2>
          <p className="text-slate-600 mt-2 text-left">
            The Gemini API key is missing. Please set the <code>API_KEY</code> environment variable in your terminal before running the application.
          </p>
          <div className="mt-4 text-left text-sm bg-slate-100 p-4 rounded-md space-y-3">
            <div>
                <p className="font-semibold">For Mac/Linux:</p>
                <code className="block bg-slate-200 p-2 rounded text-xs mt-1 w-full overflow-x-auto">export API_KEY='your_api_key_here'</code>
            </div>
            <div>
                <p className="font-semibold">For Windows (Command Prompt):</p>
                <code className="block bg-slate-200 p-2 rounded text-xs mt-1 w-full overflow-x-auto">set API_KEY="your_api_key_here"</code>
            </div>
            <div>
                <p className="font-semibold">For Windows (PowerShell):</p>
                <code className="block bg-slate-200 p-2 rounded text-xs mt-1 w-full overflow-x-auto">$env:API_KEY="your_api_key_here"</code>
            </div>
          </div>
           <p className="text-slate-500 mt-4 text-sm">After setting the key, please restart the application.</p>
        </div>
      );
    }

    if (view === 'loading' || isLoading || isAnalyzing) {
      return (
        <div className="flex flex-col items-center justify-center bg-white p-12 rounded-2xl shadow-lg border border-slate-200">
          <Spinner />
          <p className="mt-6 text-lg font-medium text-slate-600 animate-pulse">
            {isAnalyzing ? 'Simplifying and identifying patient...' : (isLoading ? 'Analyzing your document...' : 'Loading patient data...')}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            This may take a moment.
          </p>
        </div>
      );
    }
    
    if (error) {
       return (
            <div className="bg-white p-8 rounded-2xl shadow-lg border border-red-200 text-center max-w-lg mx-auto">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                    <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                    </svg>
                </div>
                <h2 className="text-2xl font-bold text-red-700 mt-4">An Error Occurred</h2>
                <p className="text-slate-600 mt-2">{error}</p>
                <button
                    onClick={handleReset}
                    className="mt-6 inline-flex items-center justify-center rounded-md bg-slate-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600"
                >
                    Start Over
                </button>
            </div>
      );
    }

    if (view === 'login' && pendingAnalysis) {
      return <LoginStep patientProfile={pendingAnalysis.patient_profile} onLogin={handleLogin} onCancel={handleReset} />;
    }

    if (view === 'dashboard' && activePatientKey && patientHistory) {
      return <Dashboard patientKey={activePatientKey} history={patientHistory} onReset={handleReset} onUpdatePrescription={handleUpdatePrescription} />;
    }
    
    return <UploadStep onExtract={handleExtraction} />;
  }

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col text-slate-800">
      <Header />
      <main className="flex-grow flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-6xl mx-auto">
          {renderContent()}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default App;