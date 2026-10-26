export const eventStatusValues = ["draft", "published", "cancelled", "completed"] as const;
export const eventCategoryValues = ["Conference", "Networking", "Workshop", "Talk"] as const;

export type EventStatusValue = (typeof eventStatusValues)[number];
export type EventCategoryValue = (typeof eventCategoryValues)[number];

export type EventDraft = {
  title: string;
  description: string;
  category: EventCategoryValue;
  date: string;
  time: string;
  location: string;
  capacity: number;
  status: EventStatusValue;
};
