export type EventPhase = 'POR' | 'MA' | 'PTV';

export interface EventParticipantModel {
  riderId: number;
  riderNumber: number;
  horseId: number;
  level: number;
  classification: 'Individual' | 'Pair';
  linkedParticipantRiderId?: number | null;
}

export interface EventModel {
  id?: number;
  name: string;
  eventDescription: string;
  eventStartDate: string;
  eventEndDate: string;
  dateOfEvent: string;
  locationText: string;
  locationMapLink?: string;
  eventLogo?: string;
  levels: number[];
  phases: EventPhase[];
  participants: EventParticipantModel[];
  phase3ObstacleIds: number[];
  ptvCourseTimings: Record<number, string>;
}

export interface EventPtvScoreModel {
  eventId: number;
  obstacleId: number;
  riderId: number;
  score: number;
}

export interface SaveEventPtvScoreModel {
  riderId: number;
  score: number;
}

export interface EventPtvTimingModel {
  eventId: number;
  riderId: number;
  startTime: string;
  endTime: string;
  holdTimes: string[];
}

export interface SaveEventPtvTimingModel {
  riderId: number;
  startTime: string;
  endTime: string;
  holdTimes: string[];
}
