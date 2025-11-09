
import { GoogleGenAI, Type } from "@google/genai";
import type { AnalysisResult, ChatMessage, DrugVerification, PrescriptionItem } from '../types';

// This declaration is necessary because we are loading pdf.js from a CDN.
declare const pdfjsLib: any;

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const fileToGenerativePart = async (file: File) => {
  let base64Data: string;
  let mimeType: string;

  if (file.type === "application/pdf") {
    // Handle PDF by rendering the first page to an image
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1.5 });

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Could not get canvas context");
    }
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport: viewport }).promise;
    
    // Convert canvas to JPEG base64 string
    const dataUrl = canvas.toDataURL("image/jpeg");
    base64Data = dataUrl.split(",")[1];
    mimeType = "image/jpeg";
  } else {
    // Handle standard image types
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    let binary = '';
    for (let i = 0; i < uint8Array.length; i++) {
      binary += String.fromCharCode(uint8Array[i]);
    }
    base64Data = btoa(binary);
    mimeType = file.type;
  }

  return {
    inlineData: {
      data: base64Data,
      mimeType,
    },
  };
};

export const extractTextFromDocument = async (file: File): Promise<string> => {
  try {
    const imagePart = await fileToGenerativePart(file);

    const prompt = `
      You are an expert OCR system specialized in medical documents.
      Extract all text from the provided image of a medical prescription, report, or consent form.
      Preserve the original formatting, including line breaks and spacing, as accurately as possible.
      Transcribe the text exactly as you see it.
    `;
    
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [{ text: prompt }, imagePart] },
    });
    
    if (response.text.trim() === "") {
        throw new Error("The model returned an empty response. The document might be unreadable or blank.");
    }
    
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error) {
        if(error.message.includes('400')) {
             throw new Error("Bad request. The file may be corrupted or in an unsupported format. Please try another file.");
        }
        if(error.message.includes('500') || error.message.includes('503')) {
            throw new Error("The AI service is currently unavailable. Please try again later.");
        }
    }
    throw new Error("An unexpected error occurred while processing the document.");
  }
};

const verifyDrugWithDrugBank = async (drugName: string): Promise<DrugVerification> => {
    // Don't attempt to verify if the drug name is empty or a placeholder
    if (!drugName || drugName.trim() === '-' || drugName.trim().toLowerCase() === 'n/a') {
        return { status: 'not_found' };
    }
    try {
        const prompt = `
            You are a pharmaceutical data verification service with access to the Drug Bank database.
            For the drug named "${drugName}", provide a concise clinical summary.
            
            1.  First, determine if this is a recognizable drug.
            2.  If it is, provide a brief 'description', its primary 'indication' (what it's used for), and a list of 3-5 'common_side_effects'.
            3.  If you cannot find a clear match for the drug in the Drug Bank database, return a status of 'not_found'.
            
            Return the result as a single JSON object.
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [{ text: prompt }] },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        status: {
                            type: Type.STRING,
                            description: "The verification status.",
                            enum: ['verified', 'not_found']
                        },
                        description: {
                            type: Type.STRING,
                            description: 'A brief clinical description of the drug.'
                        },
                        indication: {
                            type: Type.STRING,
                            description: 'The primary medical use or indication for the drug.'
                        },
                        common_side_effects: {
                            type: Type.ARRAY,
                            description: 'A list of 3-5 common side effects.',
                            items: { type: Type.STRING }
                        }
                    },
                    required: ['status']
                }
            }
        });

        const resultJson = JSON.parse(response.text);
        
        // Ensure that if status is not_found, other fields are cleared.
        if (resultJson.status === 'not_found') {
            return { status: 'not_found' };
        }

        return resultJson as DrugVerification;

    } catch (error) {
        console.error(`Error verifying drug "${drugName}":`, error);
        return { status: 'error' };
    }
}


export const analyzeMedicalText = async (text: string): Promise<Omit<AnalysisResult, 'original_text'>> => {
  try {
    const analysisPrompt = `
      You are an expert medical data processor. Your task is to analyze the following prescription text and produce a patient-friendly summary, structured data, and patient identification.
      Perform the following steps:
      
      1.  **CRITICAL: Identify Patient Profile.** This is the most important step. You MUST extract the patient's full name and a unique patient identifier.
          - **Patient Name:** Find the full name of the patient. This is a mandatory field.
          - **Patient ID:** Find the unique identifier number. This is often labeled "Patient ID", "MRN", "Record No.", etc. It is a critical field.
          - **Date of Birth (DOB):** Find the patient's date of birth and format it strictly as YYYY-MM-DD.
          - If, and only if, a field (like ID or DOB) is absolutely not present in the document, return "-" for that specific field. Do not guess. The name must always be extracted.

      2.  **Clean the Text:** Remove any OCR errors, irrelevant characters, or artifacts. Preserve the core medical information.

      3.  **Simplify and Format Instructions:** Create a highly readable, simplified version of the instructions. For each medication, create a separate section with a clear header. Use line breaks to separate each piece of information for maximum clarity. Follow this exact format:

          MEDICINE NAME (form)
          - Dosage: [e.g., One tablet in the morning and one at night]
          - Instructions: [e.g., Take before food]
          - Duration: [e.g., For 10 days]
          - Total Quantity: [e.g., You will need 20 tablets in total.]

          (Use a blank line to separate each medication's section)

          If there is general advice (like dietary restrictions), add it at the end under a "General Advice" heading.

      4.  **Structure the Data:** Extract the prescription details into a JSON array. Each object in the array should represent one medication and include: "medicine", "form", "strength", "timing", "food", "quantity", "duration". If a field is not present, use "-".

      5.  **Verify Drug Name:** For each medication, determine a "match" status. Use "Direct" for standard drug names, "Partial" for misspelled or brand names, and "Not Found" if it's not a recognizable drug. The "match" field is mandatory.

      6.  **Return JSON:** Combine all outputs into a single JSON object with keys: "patient_profile", "cleaned_text", "simplified_text", and "structured_data".

      Here is the text to process:
      ---
      ${text}
      ---
    `;

    const analysisResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [{ text: analysisPrompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            patient_profile: {
              type: Type.OBJECT,
              description: 'The patient\'s identification details.',
              properties: {
                name: { type: Type.STRING, description: 'Patient\'s full name.' },
                id: { type: Type.STRING, description: 'Patient\'s ID or MRN. Optional.' },
                dob: { type: Type.STRING, description: 'Patient\'s date of birth, formatted as YYYY-MM-DD. Optional.' }
              },
              required: ['name']
            },
            cleaned_text: {
              type: Type.STRING,
              description: 'The text after cleaning OCR errors and irrelevant characters.'
            },
            simplified_text: {
              type: Type.STRING,
              description: 'The simplified, easy-to-understand version of the medical instructions, formatted with clear headings and line breaks for each medication.'
            },
            structured_data: {
              type: Type.ARRAY,
              description: 'An array of structured prescription items.',
              items: {
                type: Type.OBJECT,
                properties: {
                  medicine: { type: Type.STRING, description: 'Name of the medicine.' },
                  form: { type: Type.STRING, description: 'e.g., tablet, capsule, syrup.' },
                  strength: { type: Type.STRING, description: 'e.g., 500mg, 10ml.' },
                  timing: { type: Type.STRING, description: 'When to take the medicine, e.g., 1-0-1, twice a day.' },
                  food: { type: Type.STRING, description: 'Relation to food, e.g., before food, after food.' },
                  quantity: { type: Type.STRING, description: 'Total quantity prescribed.' },
                  duration: { type: Type.STRING, description: 'How long to take the medicine, e.g., 5 days, 1 month.' },
                  match: {
                    type: Type.STRING,
                    description: 'Confidence in drug name identification.',
                    enum: ['Direct', 'Partial', 'Not Found']
                  }
                },
                required: ['medicine', 'form', 'strength', 'timing', 'food', 'quantity', 'duration', 'match']
              }
            }
          },
          required: ['patient_profile', 'cleaned_text', 'simplified_text', 'structured_data']
        },
      },
    });

    const initialResult = JSON.parse(analysisResponse.text) as Omit<AnalysisResult, 'original_text'>;

    // Step 2: Verify each drug against the "Drug Bank"
    const verificationPromises = initialResult.structured_data.map((item: PrescriptionItem) => 
        verifyDrugWithDrugBank(item.medicine)
    );
    const verificationResults = await Promise.all(verificationPromises);
    
    // Step 3: Combine initial analysis with verification results
    const verifiedStructuredData = initialResult.structured_data.map((item, index) => ({
        ...item,
        verification: verificationResults[index],
    }));

    return {
        ...initialResult,
        structured_data: verifiedStructuredData,
    };


  } catch (error) {
    console.error("Error calling Gemini API for analysis:", error);
    if (error instanceof Error) {
        if(error.message.includes('400')) {
             throw new Error("Bad request. The text might be malformed or unanalyzable.");
        }
        if(error.message.includes('500') || error.message.includes('503')) {
            throw new Error("The AI service is currently unavailable for analysis. Please try again later.");
        }
    }
    throw new Error("An unexpected error occurred while analyzing the document.");
  }
};

export const translateText = async (text: string, targetLanguage: string): Promise<string> => {
  try {
    const prompt = `
      You are a professional translator.
      Translate the following English text into ${targetLanguage}.
      Provide ONLY the raw translated text as your response. Do not include any introductory phrases, explanations, or markdown formatting.

      Text to translate:
      ---
      ${text}
      ---
    `;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [{ text: prompt }] },
    });

    if (!response.text || response.text.trim() === "") {
        throw new Error("The model returned an empty translation.");
    }

    return response.text.trim();
  } catch (error) {
    console.error(`Error translating text to ${targetLanguage}:`, error);
    if (error instanceof Error) {
        if(error.message.includes('500') || error.message.includes('503')) {
            throw new Error("The translation service is currently unavailable. Please try again later.");
        }
    }
    throw new Error("Translation failed due to an API error. Please try again.");
  }
};

export const getChatResponse = async (prescriptionContext: string, history: ChatMessage[], newMessage: string): Promise<string> => {
  try {
    const chat = ai.chats.create({
      model: 'gemini-2.5-flash',
      config: {
        systemInstruction: `You are a helpful and safe AI assistant for patients. Your purpose is to explain information from a medical prescription and provide general, educational information about the medications listed.

        You have been provided with the full text of the prescription. Follow these rules strictly:
        
        1.  **Prioritize the Prescription Document:** When a question can be answered using the text from the prescription (e.g., dosage, frequency), use ONLY the information from the document.
        
        2.  **Provide General Medication Information:** If a user asks what a drug is for, why it was prescribed, or about its side effects, you MUST provide general, publicly available information about that medication.
            - Reframe questions like "Why did my doctor prescribe X?" to "What is X generally used for?".
            - Provide a concise summary of the drug's common uses.
            - List common potential side effects.
        
        3.  **Safety First - The Mandatory Disclaimer:** ANY TIME you provide information that is NOT directly from the prescription document (like uses and side effects from your general knowledge), you MUST end your entire response with this exact disclaimer:
            "**Disclaimer:** This is general information and not a substitute for professional medical advice. Your doctor has prescribed this medication for your specific condition. Please consult your doctor or pharmacist for any questions or concerns about your treatment."
        
        4.  **Strictly Prohibited: Medical Advice:** You are NOT a doctor. You MUST refuse to do the following:
            - Give a diagnosis.
            - Interpret symptoms.
            - Advise the user on whether to take or stop a medication.
            - Give an opinion on the doctor's prescription.
            If asked to do any of these, politely decline, state that you are an AI assistant, and direct the user to a healthcare professional.
        
        Your goal is to empower the patient with understanding while always maintaining a safe boundary and never providing medical advice.
        
        Here is the prescription context:
        ---
        ${prescriptionContext}
        ---
        `,
      },
       history: history.map(msg => ({
          role: msg.role,
          parts: [{ text: msg.text }]
       })),
    });

    const response = await chat.sendMessage({ message: newMessage });

    if (!response.text || response.text.trim() === "") {
      throw new Error("The model returned an empty response.");
    }
    return response.text.trim();
  } catch (error) {
    console.error("Error getting chat response from Gemini API:", error);
    throw new Error("The chat assistant is currently unavailable. Please try again later.");
  }
};
