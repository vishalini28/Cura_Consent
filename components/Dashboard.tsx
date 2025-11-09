import React, { useState, useMemo } from 'react';
import type { Prescription } from '../types';
import { PrescriptionDetail } from './PrescriptionDetail';
import { ChatAssistant } from './ChatAssistant';
import { UserIcon } from './icons/UserIcon';
import { CalendarIcon } from './icons/CalendarIcon';
import { LogoutIcon } from './icons/LogoutIcon';
import { DocumentTextIcon } from './icons/DocumentTextIcon';


interface DashboardProps {
  patientKey: string;
  history: Prescription[];
  onReset: () => void;
  onUpdatePrescription: (prescription: Prescription) => void;
}

const PatientHeader: React.FC<{ patientProfile: Prescription['analysis']['patient_profile']; onReset: () => void }> = ({ patientProfile, onReset }) => {
    return (
        <div className="bg-white p-4 sm:p-6 rounded-t-2xl border-b border-slate-200">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Patient Dashboard</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
                        <div className="flex items-center gap-2">
                            <UserIcon className="h-5 w-5 text-slate-400" />
                            <strong className="font-medium text-slate-800">{patientProfile.name}</strong>
                        </div>
                        <div className="flex items-center gap-2">
                            <DocumentTextIcon className="h-5 w-5 text-slate-400" />
                            <span>ID: {patientProfile.id}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <CalendarIcon className="h-5 w-5 text-slate-400" />
                            <span>DOB: {patientProfile.dob}</span>
                        </div>
                    </div>
                </div>
                <button
                    onClick={onReset}
                    className="inline-flex items-center gap-x-2 rounded-md bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-200 ring-1 ring-inset ring-slate-300"
                    >
                    <LogoutIcon className="h-5 w-5" />
                    New Patient
                </button>
            </div>
        </div>
    );
};

const HistoryList: React.FC<{
    history: Prescription[];
    selectedId: number;
    onSelect: (id: number) => void;
}> = ({ history, selectedId, onSelect }) => {
    return (
        <aside className="w-full lg:w-1/3 xl:w-1/4 bg-slate-50 border-r border-slate-200 p-4">
            <h3 className="text-lg font-semibold text-slate-800 mb-4 px-2">Prescription History</h3>
            <nav className="flex flex-col space-y-1">
                {history.map(item => (
                    <button
                        key={item.id}
                        onClick={() => onSelect(item.id)}
                        className={`w-full text-left p-3 rounded-lg transition-colors duration-150 ${
                            selectedId === item.id 
                                ? 'bg-blue-100 text-blue-800 font-semibold shadow-sm' 
                                : 'text-slate-600 hover:bg-slate-200'
                        }`}
                        >
                        <p className="font-medium truncate">{item.fileName}</p>
                        <p className="text-xs mt-1">
                            {new Date(item.uploadDate).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                            })}
                        </p>
                    </button>
                ))}
            </nav>
        </aside>
    );
}


export const Dashboard: React.FC<DashboardProps> = ({ history, onReset, onUpdatePrescription }) => {
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<number>(history[0]?.id);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const selectedPrescription = useMemo(() => {
    return history.find(p => p.id === selectedPrescriptionId) || history[0];
  }, [selectedPrescriptionId, history]);

  const patientProfile = selectedPrescription.analysis.patient_profile;

  const handleUpdateHistory = (updatedHistory: Prescription['chatHistory']) => {
    const updatedPrescription = { ...selectedPrescription, chatHistory: updatedHistory };
    onUpdatePrescription(updatedPrescription);
  };

  return (
    <div className="relative bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden animate-fade-in w-full">
        <PatientHeader patientProfile={patientProfile} onReset={onReset} />
        <div className="flex flex-col lg:flex-row min-h-[60vh]">
            <HistoryList history={history} selectedId={selectedPrescription.id} onSelect={setSelectedPrescriptionId} />
            <main className="w-full lg:w-2/3 xl:w-3/4 p-4 sm:p-6 lg:p-8 overflow-y-auto">
                {selectedPrescription && <PrescriptionDetail prescription={selectedPrescription} />}
            </main>
        </div>

        {/* Floating Action Button for Chat */}
        <div className="absolute bottom-6 right-6 z-20">
            <button
                onClick={() => setIsChatOpen(true)}
                className="bg-blue-600 text-white rounded-full h-16 w-16 flex items-center justify-center shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-transform transform hover:scale-110"
                aria-label="Open chat assistant"
            >
                <span className="text-4xl" role="img" aria-label="AI Assistant">🤖</span>
            </button>
        </div>

        {/* Chat Window */}
        {isChatOpen && selectedPrescription && (
            <ChatAssistant
                prescription={selectedPrescription}
                onClose={() => setIsChatOpen(false)}
                onUpdateHistory={handleUpdateHistory}
            />
        )}
    </div>
  );
};