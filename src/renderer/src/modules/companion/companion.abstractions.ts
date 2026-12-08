import { ConnectionState } from "../connection/connection.abstractions";

export type CompanionStepId = "connect" | "hello" | "voice" | "scene";

export type CompanionActionId =
  | "reconnect"
  | "focus-composer"
  | "start-mic"
  | "open-settings";

export interface CompanionJourneyInput {
  connectionState: ConnectionState;
  hasHumanMessage: boolean;
  micOn: boolean;
  scenePersonalized: boolean;
}

export interface CompanionStep {
  id: CompanionStepId;
  complete: boolean;
  action: CompanionActionId | null;
}

export interface CompanionJourney {
  steps: CompanionStep[];
  completedCount: number;
  totalCount: number;
  percent: number;
  isComplete: boolean;
  nextStepId: CompanionStepId | null;
}

export interface ConversationMessageLike {
  role: "ai" | "human";
  type?: "text" | "tool_call_status";
  content?: string;
}

export interface ConversationRhythm {
  humanCount: number;
  aiCount: number;
  toolCount: number;
  textCount: number;
  totalCount: number;
  humanShare: number;
  aiShare: number;
}
