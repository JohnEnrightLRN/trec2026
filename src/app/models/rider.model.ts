export interface RiderModel {
  id?: number;
  name: string;
  dob: string;
  riderType: 'senior' | 'junior';
  level: number;
  contactPhone: string;
  emergencyPhone: string;
  medicalConditions?: string;
  image?: string;
  horseId?: number | null;
}
