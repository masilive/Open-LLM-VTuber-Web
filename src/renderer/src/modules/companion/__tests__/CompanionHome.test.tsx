import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CompanionHome } from "../CompanionHome";
import { renderWithProviders } from "@/test/render";

const mocks = vi.hoisted(() => ({
  reconnect: vi.fn(),
  startMic: vi.fn(),
  openSettings: vi.fn(),
  wsState: "CLOSED" as "CONNECTING" | "OPEN" | "CLOSING" | "CLOSED",
  messages: [] as Array<Record<string, unknown>>,
  aiState: "idle",
  micOn: false,
  cameraActive: false,
  screenActive: false,
  isDefaultBackground: true,
  confName: "Mao",
  samples: [] as Array<{ latencyMs: number; at: number }>,
  latestMs: null as number | null,
  quality: "offline" as string,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/context/websocket-context", () => ({
  useWebSocket: () => ({
    wsState: mocks.wsState,
    reconnect: mocks.reconnect,
    baseUrl: "http://backend.test",
  }),
}));
vi.mock("@/context/chat-history-context", () => ({
  useChatHistory: () => ({ messages: mocks.messages }),
}));
vi.mock("@/context/ai-state-context", () => ({
  useAiState: () => ({ aiState: mocks.aiState }),
}));
vi.mock("@/context/vad-context", () => ({
  useVAD: () => ({ micOn: mocks.micOn, startMic: mocks.startMic }),
}));
vi.mock("@/context/camera-context", () => ({
  useCamera: () => ({ isStreaming: mocks.cameraActive }),
}));
vi.mock("@/context/screen-capture-context", () => ({
  useScreenCaptureContext: () => ({ isStreaming: mocks.screenActive }),
}));
vi.mock("@/context/bgurl-context", () => ({
  useBgUrl: () => ({ isDefaultBackground: mocks.isDefaultBackground }),
}));
vi.mock("@/context/character-config-context", () => ({
  useConfig: () => ({ confName: mocks.confName }),
}));
vi.mock("../../connection/use-connection-status", () => ({
  useConnectionStatus: () => ({
    model: {
      samples: mocks.samples,
      quality: mocks.quality,
      stats: { latestMs: mocks.latestMs },
    },
  }),
}));

function renderHome() {
  return renderWithProviders(<CompanionHome onOpenSettings={mocks.openSettings} />);
}

describe("CompanionHome", () => {
  beforeEach(() => {
    mocks.wsState = "CLOSED";
    mocks.messages = [];
    mocks.aiState = "idle";
    mocks.micOn = false;
    mocks.cameraActive = false;
    mocks.screenActive = false;
    mocks.isDefaultBackground = true;
    mocks.confName = "Mao";
    mocks.samples = [];
    mocks.latestMs = null;
    mocks.quality = "offline";
    vi.clearAllMocks();
    document.getElementById("conversation-composer-input")?.remove();
  });

  it("turns an empty offline state into four visible, user-controlled next steps", () => {
    renderHome();

    expect(screen.getByTestId("companion-home")).toBeInTheDocument();
    expect(screen.getByText("Mao")).toBeInTheDocument();
    expect(screen.getByText("companion.journeyHelp")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByText("companion.noMessagesYet")).toBeInTheDocument();
    expect(screen.getByText("connection.waitingForHeartbeat")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("performs reconnect, composer-focus, microphone, and settings actions", () => {
    const textarea = document.createElement("textarea");
    textarea.id = "conversation-composer-input";
    document.body.appendChild(textarea);
    renderHome();

    fireEvent.click(screen.getByRole("button", { name: /companion\.steps\.connect\.title/ }));
    fireEvent.click(screen.getByRole("button", { name: /companion\.steps\.hello\.title/ }));
    fireEvent.click(screen.getByRole("button", { name: /companion\.steps\.voice\.title/ }));
    fireEvent.click(screen.getByRole("button", { name: /companion\.steps\.scene\.title/ }));

    expect(mocks.reconnect).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(textarea);
    expect(mocks.startMic).toHaveBeenCalledTimes(1);
    expect(mocks.openSettings).toHaveBeenCalledTimes(1);
  });

  it("keeps an in-progress connection disabled instead of offering duplicate reconnection", () => {
    mocks.wsState = "CONNECTING";
    renderHome();

    const connectStep = screen.getByRole("button", {
      name: /companion\.steps\.connect\.title/,
    });
    expect(connectStep).toBeDisabled();
    fireEvent.click(connectStep);
    expect(mocks.reconnect).not.toHaveBeenCalled();
  });

  it("shows completion, provider recovery guidance, latency, rhythm, and avatar evidence", () => {
    mocks.wsState = "OPEN";
    mocks.micOn = true;
    mocks.cameraActive = true;
    mocks.confName = "";
    mocks.messages = [
      { role: "human", content: "hello" },
      { role: "ai", type: "text", content: "hi", avatar: "mao.png" },
      { role: "ai", type: "tool_call_status", content: "tool" },
      { role: "ai", type: "text", content: "Error calling the Gemini endpoint" },
    ];
    mocks.samples = [
      { latencyMs: 20, at: 1 },
      { latencyMs: 12, at: 2 },
    ];
    mocks.latestMs = 12;
    mocks.quality = "excellent";
    renderHome();

    expect(screen.getAllByText("companion.fallbackName").length).toBeGreaterThan(0);
    expect(screen.getByText("companion.journeyComplete")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByRole("alert")).toHaveTextContent("companion.providerSnagTitle");
    expect(screen.getByText("12 ms")).toBeInTheDocument();
    expect(screen.getByText("connection.quality.excellent")).toBeInTheDocument();
    expect(screen.getByLabelText("companion.connectionChartLabel")).toBeInTheDocument();
    expect(screen.getByLabelText("companion.rhythmChartLabel")).toBeInTheDocument();
    expect(screen.getByText("1 companion.toolUses")).toBeInTheDocument();
    expect(screen.getByAltText("companion.fallbackName avatar")).toHaveAttribute(
      "src",
      "http://backend.test/avatars/mao.png",
    );
  });

  it("treats screen sharing or a custom background as a personalized scene", () => {
    mocks.wsState = "OPEN";
    mocks.micOn = true;
    mocks.messages = [{ role: "human", type: "text", content: "hello" }];
    mocks.screenActive = true;
    const { unmount } = renderHome();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    unmount();

    mocks.screenActive = false;
    mocks.isDefaultBackground = false;
    renderHome();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });
});
