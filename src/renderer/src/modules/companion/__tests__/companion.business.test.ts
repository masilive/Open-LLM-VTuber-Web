import { describe, expect, it } from "vitest";
import {
  buildCompanionJourney,
  buildConversationRhythm,
  findLatestProviderSnag,
} from "../companion.business";

describe("buildCompanionJourney", () => {
  it("builds an incomplete journey with contextual next actions", () => {
    const journey = buildCompanionJourney({
      connectionState: "CLOSED",
      hasHumanMessage: false,
      micOn: false,
      scenePersonalized: false,
    });

    expect(journey.steps).toEqual([
      { id: "connect", complete: false, action: "reconnect" },
      { id: "hello", complete: false, action: "focus-composer" },
      { id: "voice", complete: false, action: "start-mic" },
      { id: "scene", complete: false, action: "open-settings" },
    ]);
    expect(journey).toMatchObject({
      completedCount: 0,
      totalCount: 4,
      percent: 0,
      isComplete: false,
      nextStepId: "connect",
    });
  });

  it("treats connecting as in-progress rather than offering a duplicate reconnect", () => {
    const journey = buildCompanionJourney({
      connectionState: "CONNECTING",
      hasHumanMessage: true,
      micOn: true,
      scenePersonalized: true,
    });

    expect(journey.steps[0]).toEqual({
      id: "connect",
      complete: false,
      action: null,
    });
    expect(journey.steps.slice(1).every((step) => step.complete && step.action === null)).toBe(true);
    expect(journey.percent).toBe(75);
    expect(journey.nextStepId).toBe("connect");
  });

  it("marks every step complete and removes actions when the room is ready", () => {
    const journey = buildCompanionJourney({
      connectionState: "OPEN",
      hasHumanMessage: true,
      micOn: true,
      scenePersonalized: true,
    });

    expect(journey.isComplete).toBe(true);
    expect(journey.percent).toBe(100);
    expect(journey.nextStepId).toBeNull();
    expect(journey.steps.every((step) => step.complete && step.action === null)).toBe(true);
  });

  it("allows reconnection while a connection is closing", () => {
    const journey = buildCompanionJourney({
      connectionState: "CLOSING",
      hasHumanMessage: false,
      micOn: false,
      scenePersonalized: false,
    });
    expect(journey.steps[0].action).toBe("reconnect");
  });
});

describe("buildConversationRhythm", () => {
  it("counts humans, AI messages, and tool events with shares", () => {
    const rhythm = buildConversationRhythm([
      { role: "human", content: "hi" },
      { role: "ai", content: "hello" },
      { role: "ai", content: "again", type: "text" },
      { role: "ai", type: "tool_call_status", content: "tool" },
    ]);

    expect(rhythm).toEqual({
      humanCount: 1,
      aiCount: 2,
      toolCount: 1,
      textCount: 3,
      totalCount: 4,
      humanShare: 1 / 3,
      aiShare: 2 / 3,
    });
  });

  it("returns zeroed shares for an empty conversation", () => {
    expect(buildConversationRhythm([])).toEqual({
      humanCount: 0,
      aiCount: 0,
      toolCount: 0,
      textCount: 0,
      totalCount: 0,
      humanShare: 0,
      aiShare: 0,
    });
  });
});

describe("findLatestProviderSnag", () => {
  it("returns the newest visible AI error text", () => {
    expect(
      findLatestProviderSnag([
        { role: "ai", content: "Error calling the model" },
        { role: "human", content: "error text from a user is ignored" },
        { role: "ai", type: "tool_call_status", content: "failed tool" },
        { role: "ai", type: "text", content: "Timed out while responding" },
      ]),
    ).toBe("Timed out while responding");
  });

  it("returns null when no visible AI failure exists", () => {
    expect(
      findLatestProviderSnag([
        { role: "human", content: "error" },
        { role: "ai", content: "all is well" },
        { role: "ai", type: "tool_call_status", content: "failed" },
      ]),
    ).toBeNull();
    expect(findLatestProviderSnag([])).toBeNull();
  });
});
