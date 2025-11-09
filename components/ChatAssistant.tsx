import React, { useState, useEffect, useRef } from 'react';
import type { Prescription, ChatMessage } from '../types';
import { getChatResponse } from '../services/geminiService';
import { XMarkIcon } from './icons/XMarkIcon';
import { PaperAirplaneIcon } from './icons/PaperAirplaneIcon';
import { UserIcon } from './icons/UserIcon';
import { Spinner } from './Spinner';

interface ChatAssistantProps {
  prescription: Prescription;
  onClose: () => void;
  onUpdateHistory: (history: ChatMessage[]) => void;
}

export const ChatAssistant: React.FC<ChatAssistantProps> = ({ prescription, onClose, onUpdateHistory }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  
  // Effect to initialize messages and trigger the floating greeting
  useEffect(() => {
    const initialHistory = prescription.chatHistory || [];
    if (initialHistory.length === 0) {
      // This is a new chat, create a greeting message and trigger the bubble
      const greetingMessage: ChatMessage = {
        role: 'model',
        text: `I'm your AI assistant. You can ask me questions about your prescription, and I can provide general information about your medications. Please remember, I cannot give medical advice.`
      };
      setMessages([greetingMessage]);
      setShowGreeting(true);
    } else {
      // This is an existing chat, load the history
      setMessages(initialHistory);
      setShowGreeting(false);
    }
  }, [prescription]);

  // Effect to hide the floating greeting bubble after 10 seconds
  useEffect(() => {
    if (showGreeting) {
      const timer = setTimeout(() => {
        setShowGreeting(false);
      }, 10000); // 10 seconds
      return () => clearTimeout(timer);
    }
  }, [showGreeting]);

  useEffect(scrollToBottom, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim() || isLoading) return;

    const newMessages: ChatMessage[] = [...messages, { role: 'user', text: userInput }];
    setMessages(newMessages);
    setUserInput('');
    setIsLoading(true);

    try {
      const modelResponse = await getChatResponse(
        prescription.analysis.original_text,
        newMessages,
        userInput
      );
      
      const updatedHistory: ChatMessage[] = [...newMessages, { role: 'model', text: modelResponse }];
      setMessages(updatedHistory);
      onUpdateHistory(updatedHistory);

    } catch (error) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : "Sorry, I couldn't get a response.";
      setMessages([...newMessages, { role: 'model', text: `Error: ${errorMessage}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-40 flex items-center justify-center animate-fade-in" onClick={onClose}>
      <div 
        className="relative z-50 bg-white rounded-2xl shadow-2xl w-full max-w-lg h-[90vh] max-h-[700px] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex-shrink-0 bg-slate-50 p-4 border-b border-slate-200">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-bold text-slate-800">AI Prescription Assistant</h3>
              <p className="text-sm text-slate-500">
                Ask questions about: <span className="font-medium">{prescription.fileName}</span>
              </p>
            </div>
            <button onClick={onClose} className="p-2 rounded-full text-slate-500 hover:bg-slate-200 hover:text-slate-800">
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-grow p-4 overflow-y-auto bg-slate-100">
          <div className="space-y-4">
            {messages.map((msg, index) => (
              <div key={index} className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'model' && (
                  <div className="relative flex-shrink-0">
                    <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white">
                      <span className="text-lg" role="img" aria-label="AI Assistant">🤖</span>
                    </div>

                    {/* Floating Greeting Bubble */}
                    {index === 0 && (
                      <div
                        className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-max max-w-xs transition-all duration-300 ease-out ${
                          showGreeting ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
                        }`}
                      >
                        <div className="bg-blue-600 text-white px-3 py-1.5 rounded-lg shadow-md text-sm">
                            Hello, {prescription.analysis.patient_profile.name}!
                        </div>
                        {/* Caret */}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-blue-600"></div>
                      </div>
                    )}
                  </div>
                )}
                <div className={`max-w-xs md:max-w-md px-4 py-2 rounded-2xl ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'}`}>
                  <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                </div>
                {msg.role === 'user' && (
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
                    <UserIcon className="h-5 w-5" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start gap-3 justify-start">
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white">
                  <span className="text-lg" role="img" aria-label="AI Assistant">🤖</span>
                </div>
                <div className="max-w-xs md:max-w-md px-4 py-3 rounded-2xl bg-white text-slate-800 border border-slate-200 rounded-bl-none">
                   <div className="flex items-center gap-2">
                        <span className="h-2 w-2 bg-slate-400 rounded-full animate-pulse delay-0"></span>
                        <span className="h-2 w-2 bg-slate-400 rounded-full animate-pulse delay-150"></span>
                        <span className="h-2 w-2 bg-slate-400 rounded-full animate-pulse delay-300"></span>
                   </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Form */}
        <div className="flex-shrink-0 p-4 bg-white border-t border-slate-200">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-grow block w-full rounded-full border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2.5 px-4"
              autoFocus
            />
            <button
              type="submit"
              disabled={isLoading || !userInput.trim()}
              className="inline-flex items-center justify-center rounded-full h-11 w-11 bg-blue-600 text-white shadow-sm hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
            >
              <PaperAirplaneIcon className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};