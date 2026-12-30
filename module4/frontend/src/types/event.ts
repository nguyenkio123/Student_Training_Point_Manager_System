export type RegistrationResultValue = 'pending' | 'successful' | 'unsuccessful';

export type EventTimeStatus = 'upcoming' | 'ongoing' | 'ended';

export interface EventCategoryDTO {
  id: string;
  code: string;
  name: string;
}

export interface ParticipationTypeDTO {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export interface EventMetaDTO {
  categories: EventCategoryDTO[];
  participationTypes: ParticipationTypeDTO[];
}

export interface MyRegistrationBriefDTO {
  id: string;
  result: RegistrationResultValue;
  participationTypeId: string;
  registeredAt: string;
}

export interface EventDTO {
  id: string;
  title: string;
  description: string | null;
  semester: string;
  location: string | null;
  startTime: string;
  endTime: string;
  maxParticipants: number | null;
  registeredCount: number;
  timeStatus: EventTimeStatus;
  category: EventCategoryDTO;
  manager: { id: string; fullName: string };
  myRegistration: MyRegistrationBriefDTO | null;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationDTO {
  id: string;
  result: RegistrationResultValue;
  registeredAt: string;
  evaluatedAt: string | null;
  note: string | null;
  points: number | null;
  participationType: { id: string; code: string; name: string };
  user: {
    id: string;
    fullName: string;
    studentCode: string | null;
    email: string;
    className: string | null;
  };
  event: {
    id: string;
    title: string;
    semester: string;
    location: string | null;
    startTime: string;
    endTime: string;
    categoryCode: string;
    categoryName: string;
  };
}
