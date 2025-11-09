import type { Prescription } from '../types';

const STORAGE_PREFIX = 'curaConsent_';
const ACTIVE_PATIENT_KEY = `${STORAGE_PREFIX}activePatientKey`;

/**
 * Saves a prescription to a patient's history in localStorage.
 * @param patientKey A unique identifier for the patient (e.g., name-dob).
 * @param prescription The new prescription object to add.
 */
export const savePrescription = (patientKey: string, prescription: Prescription): void => {
  try {
    const storageKey = `${STORAGE_PREFIX}${patientKey}`;
    const existingHistory = getPatientHistory(patientKey) || [];
    const updatedHistory = [prescription, ...existingHistory];
    localStorage.setItem(storageKey, JSON.stringify(updatedHistory));
  } catch (error) {
    console.error("Failed to save prescription to localStorage:", error);
    // Optionally, alert the user that their data could not be saved.
  }
};

/**
 * Updates an existing prescription in a patient's history.
 * @param patientKey The unique identifier for the patient.
 * @param updatedPrescription The prescription object with the updated data.
 */
export const updatePrescription = (patientKey: string, updatedPrescription: Prescription): void => {
  try {
    const storageKey = `${STORAGE_PREFIX}${patientKey}`;
    const existingHistory = getPatientHistory(patientKey);
    if (!existingHistory) {
      // Should not happen if called correctly, but good to have a safeguard.
      return;
    }
    const updatedHistory = existingHistory.map(p => p.id === updatedPrescription.id ? updatedPrescription : p);
    localStorage.setItem(storageKey, JSON.stringify(updatedHistory));
  } catch (error) {
    console.error("Failed to update prescription in localStorage:", error);
  }
};


/**
 * Retrieves a patient's entire prescription history.
 * @param patientKey The unique identifier for the patient.
 * @returns An array of Prescription objects or null if not found or on error.
 */
export const getPatientHistory = (patientKey: string): Prescription[] | null => {
  try {
    const storageKey = `${STORAGE_PREFIX}${patientKey}`;
    const data = localStorage.getItem(storageKey);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error("Failed to retrieve patient history from localStorage:", error);
    return null;
  }
};

/**
 * Sets the currently active patient key in localStorage for session persistence.
 * @param patientKey The key of the active patient.
 */
export const setActivePatientKey = (patientKey: string): void => {
  try {
    localStorage.setItem(ACTIVE_PATIENT_KEY, patientKey);
  } catch (error) {
    console.error("Failed to set active patient key in localStorage:", error);
  }
};

/**
 * Gets the currently active patient key from localStorage.
 * @returns The active patient key or null if not set.
 */
export const getActivePatientKey = (): string | null => {
  try {
    return localStorage.getItem(ACTIVE_PATIENT_KEY);
  } catch (error) {
    console.error("Failed to get active patient key from localStorage:", error);
    return null;
  }
};

/**
 * Clears the active patient key, effectively "logging out" the user.
 */
export const clearActivePatientKey = (): void => {
  try {
    localStorage.removeItem(ACTIVE_PATIENT_KEY);
  } catch (error) {
    console.error("Failed to clear active patient key from localStorage:", error);
  }
};