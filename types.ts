
export type Language = 'tr' | 'ku';

export interface HealthMetrics {
  bpm: number;
  systolic: number;
  diastolic: number;
  confidence: number;
  analysis: string;
  recommendations: string[];
}

export interface PPGDataPoint {
  time: number;
  intensity: number;
}

export enum AppState {
  IDLE = 'IDLE',
  RECORDING = 'RECORDING',
  ANALYZING = 'ANALYZING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}
