export interface ExtractionResult {
  fileName: string;
  extractedText: string;
  confidence: string;
}

export interface PrescriptionItem {
  medicine: string;
  form: string;
  strength: string;
  timing: string;
  food: string;
  quantity: string;
  duration: string;
  match: 'Direct' | 'Partial' | 'Not Found';
}

export interface PatientProfile {
  name: string;
  id: string;
  dob: string;
}

export interface AnalysisResult {
  original_text: string;
  cleaned_text: string;
  simplified_text: string;
  structured_data: PrescriptionItem[];
  patient_profile: PatientProfile;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface Prescription {
  id: number; // Unique identifier, e.g., timestamp
  fileName: string;
  uploadDate: string; // ISO string
  analysis: AnalysisResult;
  chatHistory?: ChatMessage[];
}