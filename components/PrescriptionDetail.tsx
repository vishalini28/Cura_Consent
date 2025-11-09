import React, { useState, useCallback, useEffect } from 'react';
import type { Prescription, DrugVerification } from '../types';
import { translateText } from '../services/geminiService';
import { DownloadIcon } from './icons/DownloadIcon';
import { ShareIcon } from './icons/ShareIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { ExclamationTriangleIcon } from './icons/ExclamationTriangleIcon';
import { CodeBracketIcon } from './icons/CodeBracketIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { LanguageIcon } from './icons/LanguageIcon';
import { SpeakerWaveIcon } from './icons/SpeakerWaveIcon';
import { SpeakerXMarkIcon } from './icons/SpeakerXMarkIcon';
import { Spinner } from './Spinner';

interface PrescriptionDetailProps {
  prescription: Prescription;
}

type ActiveTab = 'structured' | 'simplified' | 'extracted' | 'translated';

const languages = [
  { name: 'Telugu', code: 'te' },
  { name: 'Hindi', code: 'hi' },
  { name: 'Kannada', code: 'kn' },
  { name: 'Tamil', code: 'ta' },
];

const VerificationPill: React.FC<{ status: DrugVerification['status'] | undefined }> = ({ status }) => {
    if (status === 'verified') {
        return <span className="inline-flex items-center gap-x-1.5 rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
            Verified
        </span>
    }
    if (status === 'not_found') {
        return <span className="inline-flex items-center gap-x-1.5 rounded-full bg-yellow-100 px-2 py-1 text-xs font-medium text-yellow-800">
            <ExclamationTriangleIcon className="h-4 w-4 text-yellow-600" />
            Not Found
        </span>
    }
    return <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600">N/A</span>;
}

const AudioPlayer: React.FC<{ text: string; langCode: string }> = ({ text, langCode }) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const synth = window.speechSynthesis;

    useEffect(() => {
        // Cleanup function to stop speech when component unmounts or text changes
        return () => {
            if (synth.speaking) {
                synth.cancel();
            }
        };
    }, [text, langCode, synth]);

    const handlePlayPause = () => {
        if (!synth) {
            alert("Your browser does not support text-to-speech.");
            return;
        }

        if (isPlaying) {
            synth.cancel();
            setIsPlaying(false);
        } else {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = langCode;
            utterance.onend = () => setIsPlaying(false);
            utterance.onerror = (e) => {
                console.error("Speech synthesis error:", e);
                setIsPlaying(false);
                alert(`Could not play audio. Language '${langCode}' may not be supported on your device.`);
            }
            synth.speak(utterance);
            setIsPlaying(true);
        }
    };
    
    return (
        <button
            onClick={handlePlayPause}
            className="flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-800 disabled:opacity-50"
            disabled={!text}
        >
            {isPlaying ? <SpeakerXMarkIcon className="h-5 w-5"/> : <SpeakerWaveIcon className="h-5 w-5"/>}
            {isPlaying ? 'Stop Audio' : 'Play Audio'}
        </button>
    );
};


export const PrescriptionDetail: React.FC<PrescriptionDetailProps> = ({ prescription }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('simplified');
  const [isJsonVisible, setIsJsonVisible] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState(languages[0].name);
  const [targetLangCode, setTargetLangCode] = useState(languages[0].code);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const { analysis, fileName } = prescription;

  // Reset state when the prescription changes
  useEffect(() => {
    setTranslatedText(null);
    setTranslationError(null);
    setIsTranslating(false);
    setActiveTab('simplified');
    setExpandedIndex(null);
    setIsJsonVisible(false);
  }, [prescription.id]);
  
  const handleTranslate = useCallback(async () => {
    setIsTranslating(true);
    setTranslatedText(null);
    setTranslationError(null);
    try {
      const translation = await translateText(analysis.simplified_text, targetLanguage);
      setTranslatedText(translation);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during translation.';
      setTranslationError(errorMessage);
    } finally {
      setIsTranslating(false);
    }
  }, [analysis.simplified_text, targetLanguage]);

  const handleDownload = useCallback(() => {
    const blob = new Blob([analysis.simplified_text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName.split('.').slice(0, -1).join('.')}_simplified.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [analysis.simplified_text, fileName]);

  const handleShare = useCallback(() => {
    const shareData = {
      title: 'CuraConsent Analysis Results',
      text: `Simplified prescription for ${fileName}:\n\n${analysis.simplified_text}`,
    };
    if (navigator.share) {
      navigator.share(shareData).catch(console.error);
    } else {
      navigator.clipboard.writeText(shareData.text)
        .then(() => alert('Results copied to clipboard!'))
        .catch(console.error);
    }
  }, [fileName, analysis.simplified_text]);
  
  const TabButton: React.FC<{ tabId: ActiveTab; children: React.ReactNode }> = ({ tabId, children }) => (
    <button
      onClick={() => setActiveTab(tabId)}
      className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors duration-200 ${
        activeTab === tabId
          ? 'border-blue-600 text-blue-600'
          : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="animate-fade-in">
        <div className="flex items-center space-x-2 self-end sm:self-center justify-end">
            <button onClick={handleDownload} className="inline-flex items-center gap-x-1.5 rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50">
                <DownloadIcon className="-ml-0.5 h-5 w-5" />
                Download
            </button>
            <button onClick={handleShare} className="inline-flex items-center gap-x-1.5 rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50">
                <ShareIcon className="-ml-0.5 h-5 w-5" />
                Share
            </button>
        </div>

        <div className="mt-6">
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-4" aria-label="Tabs">
                    <TabButton tabId="simplified">Simplified Text</TabButton>
                    <TabButton tabId="structured">Structured Data</TabButton>
                    <TabButton tabId="translated">Translated Text</TabButton>
                    <TabButton tabId="extracted">Original Extracted</TabButton>
                </nav>
            </div>
          
            <div className="mt-6">
                 {activeTab === 'simplified' && (
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 prose prose-slate max-w-none">
                        <p className="whitespace-pre-wrap">{analysis.simplified_text}</p>
                    </div>
                )}
                {activeTab === 'structured' && (
                    <div>
                        <p className="text-sm text-slate-600 mb-4">Click on a row to view Drug Bank verification details.</p>
                        <div className="flow-root">
                            <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
                                <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
                                    <table className="min-w-full divide-y divide-slate-300">
                                        <thead>
                                            <tr>
                                                {['Medicine', 'Form', 'Strength', 'Timing', 'Food', 'Quantity', 'Duration', 'Verification'].map(header => (
                                                    <th key={header} scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-slate-900 sm:pl-0">{header}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 bg-white">
                                            {analysis.structured_data.map((item, index) => (
                                                <React.Fragment key={index}>
                                                    <tr onClick={() => setExpandedIndex(expandedIndex === index ? null : index)} className="cursor-pointer hover:bg-slate-50 transition-colors">
                                                        <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-slate-900 sm:pl-0">
                                                            <div className="flex items-center gap-2">
                                                                <ChevronDownIcon className={`h-4 w-4 text-slate-400 transition-transform ${expandedIndex === index ? 'rotate-180' : ''}`} />
                                                                {item.medicine}
                                                            </div>
                                                        </td>
                                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500">{item.form}</td>
                                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500">{item.strength}</td>
                                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500">{item.timing}</td>
                                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500">{item.food}</td>
                                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500">{item.quantity}</td>
                                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500">{item.duration}</td>
                                                        <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-500"><VerificationPill status={item.verification?.status} /></td>
                                                    </tr>
                                                    {expandedIndex === index && (
                                                        <tr>
                                                            <td colSpan={8} className="p-0" style={{'animation': 'fadeIn 0.5s ease-out'}}>
                                                                <div className="bg-slate-100 p-4">
                                                                    <div className="p-4 bg-white border border-slate-200 rounded-lg">
                                                                        <h4 className="text-md font-semibold text-slate-800 mb-3">
                                                                            Verification Details for <span className="text-blue-600">{item.medicine}</span>
                                                                        </h4>
                                                                        {item.verification?.status === 'verified' && item.verification.description ? (
                                                                            <div className="space-y-3 text-sm text-slate-700">
                                                                                <p><strong>Description:</strong> {item.verification.description}</p>
                                                                                <p><strong>Common Uses:</strong> {item.verification.indication}</p>
                                                                                {item.verification.common_side_effects && item.verification.common_side_effects.length > 0 && (
                                                                                    <div>
                                                                                        <strong>Common Side Effects:</strong>
                                                                                        <ul className="list-disc list-inside ml-4 mt-1 space-y-1">
                                                                                            {item.verification.common_side_effects.map((effect, i) => <li key={i}>{effect}</li>)}
                                                                                        </ul>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        ) : (
                                                                            <p className="text-sm text-slate-600">Could not verify this medication against the Drug Bank database. It may be a compound, a non-standard name, or a supplement.</p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        <div className="mt-6 border-t border-slate-200 pt-4">
                            <button onClick={() => setIsJsonVisible(!isJsonVisible)} className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-4 py-2 text-left text-sm font-medium text-slate-900 hover:bg-slate-200 focus:outline-none focus-visible:ring focus-visible:ring-blue-500/75">
                                <span className="flex items-center gap-x-2">
                                    <CodeBracketIcon className="h-5 w-5 text-slate-500" />
                                    JSON Data (including verification)
                                </span>
                                <ChevronDownIcon className={`h-5 w-5 text-slate-500 transition-transform ${isJsonVisible ? 'rotate-180' : ''}`} />
                            </button>
                            {isJsonVisible && (
                                <pre className="mt-2 bg-slate-800 text-slate-100 p-4 rounded-lg text-xs overflow-x-auto">
                                    <code>{JSON.stringify(analysis, null, 2)}</code>
                                </pre>
                            )}
                        </div>
                    </div>
                )}
               
                {activeTab === 'extracted' && (
                    <textarea
                        rows={12}
                        className="block w-full rounded-md border-0 p-3 text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 sm:text-sm bg-slate-50"
                        value={analysis.original_text}
                        readOnly
                    />
                )}
                {activeTab === 'translated' && (
                    <div>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                            <div className="flex items-center gap-x-3">
                                <label htmlFor="language-select" className="text-sm font-medium text-slate-700">Translate to:</label>
                                <select 
                                    id="language-select" 
                                    value={targetLanguage}
                                    onChange={(e) => {
                                        const selectedLang = languages.find(l => l.name === e.target.value);
                                        if (selectedLang) {
                                            setTargetLanguage(selectedLang.name);
                                            setTargetLangCode(selectedLang.code);
                                        }
                                    }}
                                    className="block w-full max-w-xs rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                                >
                                    {languages.map(lang => <option key={lang.code} value={lang.name}>{lang.name}</option>)}
                                </select>
                            </div>
                            <button 
                                type="button" 
                                onClick={handleTranslate}
                                disabled={isTranslating}
                                className="inline-flex items-center justify-center gap-x-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-wait"
                            >
                                <LanguageIcon className="h-5 w-5"/>
                                {isTranslating ? 'Translating...' : 'Translate'}
                            </button>
                        </div>

                        <div className="mt-4">
                            {isTranslating && (
                                <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg">
                                    <Spinner />
                                    <p className="mt-4 text-slate-500">Translating to {targetLanguage}...</p>
                                </div>
                            )}
                            {translationError && (
                                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg" role="alert">
                                    <strong className="font-bold">Error: </strong>
                                    <span className="block sm:inline">{translationError}</span>
                                </div>
                            )}
                            {translatedText && (
                                <div className="space-y-4">
                                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                                        <div className="flex justify-between items-center mb-2">
                                            <h4 className="text-sm font-medium text-slate-600">Translated Text ({targetLanguage})</h4>
                                            <AudioPlayer text={translatedText} langCode={targetLangCode} />
                                        </div>
                                        <textarea
                                            rows={8}
                                            className="block w-full rounded-md border-0 p-3 text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 sm:text-sm bg-white"
                                            value={translatedText}
                                            readOnly
                                        />
                                    </div>
                                     <div>
                                        <h4 className="text-sm font-medium text-slate-600 mb-2">Original Simplified English</h4>
                                        <textarea
                                            rows={5}
                                            className="block w-full rounded-md border-0 p-3 text-slate-500 shadow-sm ring-1 ring-inset ring-slate-300 sm:text-sm bg-slate-100"
                                            value={analysis.simplified_text}
                                            readOnly
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};
