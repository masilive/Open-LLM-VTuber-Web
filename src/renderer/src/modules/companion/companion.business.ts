import {
  CompanionJourney,
  CompanionJourneyInput,
  CompanionStep,
  ConversationMessageLike,
  ConversationRhythm,
} from "./companion.abstractions";

/**
 * Build a small, non-punitive onboarding journey from real product state.
 * The steps intentionally represent user control and comfort rather than
 * vanity engagement metrics.
 */
export function buildCompanionJourney(
  input: CompanionJourneyInput,
): CompanionJourney {
  const steps: CompanionStep[] = [
    {
      id: "connect",
      complete: input.connectionState === "OPEN",
      action:
        input.connectionState === "CLOSED" || input.connectionState === "CLOSING"
          ? "reconnect"
          : null,
    },
    {
      id: "hello",
      complete: input.hasHumanMessage,
      action: input.hasHumanMessage ? null : "focus-composer",
    },
    {
      id: "voice",
      complete: input.micOn,
      action: input.micOn ? null : "start-mic",
    },
    {
      id: "scene",
      complete: input.scenePersonalized,
      action: input.scenePersonalized ? null : "open-settings",
    },
  ];
  const completedCount = steps.filter((step) => step.complete).length;
  const totalCount = steps.length;
  const nextStep = steps.find((step) => !step.complete);

  return {
    steps,
    completedCount,
    totalCount,
    percent: Math.round((completedCount / totalCount) * 100),
    isComplete: completedCount === totalCount,
    nextStepId: nextStep?.id ?? null,
  };
}

/**
 * Summarize the visible conversation balance for a compact bar chart.
 */
export function buildConversationRhythm(
  messages: ConversationMessageLike[],
): ConversationRhythm {
  let humanCount = 0;
  let aiCount = 0;
  let toolCount = 0;

  for (const message of messages) {
    if (message.type === "tool_call_status") {
      toolCount += 1;
    } else if (message.role === "human") {
      humanCount += 1;
    } else {
      aiCount += 1;
    }
  }

  const textCount = humanCount + aiCount;
  return {
    humanCount,
    aiCount,
    toolCount,
    textCount,
    totalCount: textCount + toolCount,
    humanShare: textCount === 0 ? 0 : humanCount / textCount,
    aiShare: textCount === 0 ? 0 : aiCount / textCount,
  };
}

/**
 * Find the newest provider-looking failure in visible AI text so the UI can
 * pair the raw backend message with humane recovery guidance.
 */
export function findLatestProviderSnag(
  messages: ConversationMessageLike[],
): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (
      message.role === "ai" &&
      (message.type ?? "text") === "text" &&
      message.content &&
      /error|failed|timed out|unavailable/i.test(message.content)
    ) {
      return message.content;
    }
  }
  return null;
}
