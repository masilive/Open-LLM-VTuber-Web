import { Box, Button, HStack, Text, VStack } from "@chakra-ui/react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  FiActivity,
  FiAlertTriangle,
  FiCheckCircle,
  FiHeart,
  FiImage,
  FiMessageCircle,
  FiMic,
  FiWifi,
} from "react-icons/fi";
import { SafeAvatar } from "@/components/ui/safe-avatar";
import { Sparkline } from "@/components/ui/sparkline";
import { useAiState } from "@/context/ai-state-context";
import { useBgUrl } from "@/context/bgurl-context";
import { useCamera } from "@/context/camera-context";
import { useConfig } from "@/context/character-config-context";
import { useChatHistory } from "@/context/chat-history-context";
import { useScreenCaptureContext } from "@/context/screen-capture-context";
import { useVAD } from "@/context/vad-context";
import { useWebSocket } from "@/context/websocket-context";
import { useConnectionStatus } from "../connection/use-connection-status";
import {
  CompanionActionId,
  CompanionStep,
  CompanionStepId,
  ConversationMessageLike,
} from "./companion.abstractions";
import {
  buildCompanionJourney,
  buildConversationRhythm,
  findLatestProviderSnag,
} from "./companion.business";

const stepIcons: Record<CompanionStepId, JSX.Element> = {
  connect: <FiWifi />,
  hello: <FiMessageCircle />,
  voice: <FiMic />,
  scene: <FiImage />,
};

function RhythmBar({
  label,
  count,
  share,
  color,
}: {
  label: string;
  count: number;
  share: number;
  color: string;
}): JSX.Element {
  return (
    <VStack align="stretch" gap={1}>
      <HStack justify="space-between" fontSize="xs">
        <Text color="gray.400">{label}</Text>
        <Text color="gray.200" fontWeight="semibold">
          {count}
        </Text>
      </HStack>
      <Box height="7px" borderRadius="full" bg="whiteAlpha.100" overflow="hidden">
        <Box
          height="100%"
          width={`${share * 100}%`}
          bg={color}
          borderRadius="full"
          transition="width 220ms ease"
        />
      </Box>
    </VStack>
  );
}

function StepCard({
  step,
  title,
  actionLabel,
  doneLabel,
  onAction,
}: {
  step: CompanionStep;
  title: string;
  actionLabel: string;
  doneLabel: string;
  onAction: (action: CompanionActionId) => void;
}): JSX.Element {
  const body = (
    <>
      <HStack gap={1} justify="center">
        <Box
          aria-hidden="true"
          color={step.complete ? "green.300" : "blue.200"}
          display="inline-flex"
        >
          {stepIcons[step.id]}
        </Box>
        <Text fontSize="xs" fontWeight="semibold" whiteSpace="nowrap">
          {title}
        </Text>
        {step.complete && (
          <Box aria-hidden="true" color="green.300" display="inline-flex">
            <FiCheckCircle />
          </Box>
        )}
      </HStack>
      <Text fontSize="10px" color="gray.400" whiteSpace="nowrap">
        {step.complete ? doneLabel : actionLabel}
      </Text>
    </>
  );

  if (step.complete) {
    return (
      <VStack
        role="listitem"
        minW={0}
        flex="1 1 0"
        minH="52px"
        justify="center"
        gap={1}
        px={2}
        borderRadius="lg"
        borderWidth="1px"
        borderColor="green.700"
        bg="rgba(34, 197, 94, 0.08)"
      >
        {body}
      </VStack>
    );
  }

  return (
    <Box role="listitem" display="flex" minW={0} flex="1 1 0">
      <Button
      minW={0}
      width="100%"
      minH="52px"
      px={2}
      py={1}
      borderRadius="lg"
      borderWidth="1px"
      borderColor="whiteAlpha.200"
      bg="whiteAlpha.50"
      color="gray.100"
      display="flex"
      flexDirection="column"
      gap={1}
      height="auto"
      disabled={!step.action}
      onClick={() => {
        if (step.action) onAction(step.action);
      }}
      _hover={{ bg: "whiteAlpha.100" }}
      _disabled={{ opacity: 0.55, cursor: "wait" }}
    >
        {body}
      </Button>
    </Box>
  );
}

/**
 * Calm orientation surface for the companion: visible next steps, honest
 * connection quality, and conversation rhythm without vanity engagement loops.
 */
export function CompanionHome({
  onOpenSettings,
}: {
  onOpenSettings: () => void;
}): JSX.Element {
  const { t } = useTranslation();
  const { wsState, reconnect, baseUrl } = useWebSocket();
  const { messages } = useChatHistory();
  const { aiState } = useAiState();
  const { micOn, startMic } = useVAD();
  const { isStreaming: cameraActive } = useCamera();
  const { isStreaming: screenActive } = useScreenCaptureContext();
  const { isDefaultBackground } = useBgUrl();
  const { confName } = useConfig();
  const { model: connectionModel } = useConnectionStatus();

  const scenePersonalized = !isDefaultBackground || cameraActive || screenActive;
  const hasHumanMessage = messages.some(
    (message) => message.role === "human" && (message.type ?? "text") === "text",
  );
  const journey = useMemo(
    () =>
      buildCompanionJourney({
        connectionState: wsState as never,
        hasHumanMessage,
        micOn,
        scenePersonalized,
      }),
    [wsState, hasHumanMessage, micOn, scenePersonalized],
  );
  const rhythm = useMemo(
    () => buildConversationRhythm(messages as ConversationMessageLike[]),
    [messages],
  );
  const providerSnag = useMemo(
    () => findLatestProviderSnag(messages as ConversationMessageLike[]),
    [messages],
  );
  const avatarMessage = [...messages]
    .reverse()
    .find((message) => message.role === "ai" && message.avatar);
  const companionName = confName || t("companion.fallbackName");
  const avatarUrl = avatarMessage?.avatar
    ? `${baseUrl}/avatars/${avatarMessage.avatar}`
    : undefined;
  const latencyValues = connectionModel.samples.map((sample) => sample.latencyMs);
  const latestLatency = connectionModel.stats.latestMs;
  const actions: Record<CompanionActionId, () => void> = {
    reconnect,
    "focus-composer": () =>
      document.getElementById("conversation-composer-input")?.focus(),
    "start-mic": () => {
      void startMic();
    },
    "open-settings": onOpenSettings,
  };
  const runAction = (action: CompanionActionId) => actions[action]();

  return (
    <Box px={4} py={3} minH="240px" color="gray.100" data-testid="companion-home">
      <VStack align="stretch" gap={3}>
        <HStack align="center" gap={3}>
          <Box boxSize="44px" flexShrink={0}>
            <SafeAvatar src={avatarUrl} name={companionName} size="44px" />
          </Box>
          <VStack align="stretch" flex={1} gap={0} minW={0}>
            <HStack justify="space-between" gap={2}>
              <Text fontWeight="semibold" truncate>
                {companionName}
              </Text>
              <HStack gap={1} color={journey.isComplete ? "green.300" : "blue.200"} flexShrink={0}>
                <FiHeart aria-hidden="true" />
                <Text fontSize="xs" fontWeight="semibold">
                  {journey.completedCount}/{journey.totalCount}
                </Text>
              </HStack>
            </HStack>
            <Text fontSize="xs" color="gray.400" truncate>
              {t(`aiState.${aiState}`)} · {t("companion.readyWhenYouAre")}
            </Text>
          </VStack>
        </HStack>

        {providerSnag && (
          <HStack
            role="alert"
            align="flex-start"
            gap={2}
            borderRadius="lg"
            borderWidth="1px"
            borderColor="yellow.600"
            bg="rgba(234, 179, 8, 0.1)"
            px={3}
            py={2}
          >
            <Box aria-hidden="true" color="yellow.300" mt="2px">
              <FiAlertTriangle />
            </Box>
            <VStack align="stretch" gap={0} flex={1}>
              <Text fontSize="xs" fontWeight="semibold" color="yellow.100">
                {t("companion.providerSnagTitle")}
              </Text>
              <Text fontSize="xs" color="yellow.200" lineHeight="1.35">
                {t("companion.providerSnagHelp")}
              </Text>
            </VStack>
          </HStack>
        )}

        <VStack
          align="stretch"
          gap={2}
          bg="whiteAlpha.50"
          borderWidth="1px"
          borderColor="whiteAlpha.100"
          borderRadius="xl"
          p={3}
        >
          <HStack justify="space-between" gap={3}>
            <VStack align="stretch" gap={0}>
              <Text fontSize="sm" fontWeight="semibold">
                {t("companion.journeyTitle")}
              </Text>
              <Text fontSize="xs" color="gray.400">
                {journey.isComplete ? t("companion.journeyComplete") : t("companion.journeyHelp")}
              </Text>
            </VStack>
            <Text fontSize="xs" color="gray.300" fontWeight="semibold">
              {journey.percent}%
            </Text>
          </HStack>
          <Box
            role="progressbar"
            aria-label={t("companion.progressLabel")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={journey.percent}
            height="8px"
            borderRadius="full"
            overflow="hidden"
            bg="whiteAlpha.100"
          >
            <Box
              height="100%"
              width={`${journey.percent}%`}
              bg={journey.isComplete ? "green.400" : "blue.400"}
              borderRadius="full"
              transition="width 260ms ease"
            />
          </Box>
          <HStack
            role="list"
            aria-label={t("companion.stepsLabel")}
            align="stretch"
            gap={2}
            overflowX="auto"
            pb={1}
          >
            {journey.steps.map((step) => (
              <StepCard
                key={step.id}
                step={step}
                title={t(`companion.steps.${step.id}.title`)}
                actionLabel={t(`companion.steps.${step.id}.action`)}
                doneLabel={t("companion.done")}
                onAction={runAction}
              />
            ))}
          </HStack>
        </VStack>

        <HStack align="stretch" gap={2}>
          <VStack
            align="stretch"
            flex={1}
            minW={0}
            bg="whiteAlpha.50"
            borderWidth="1px"
            borderColor="whiteAlpha.100"
            borderRadius="xl"
            p={3}
            gap={2}
          >
            <HStack justify="space-between">
              <HStack gap={1} color="blue.200">
                <FiActivity aria-hidden="true" />
                <Text fontSize="xs" fontWeight="semibold">
                  {t("companion.connectionTitle")}
                </Text>
              </HStack>
              <Text fontSize="xs" color="gray.300" fontWeight="semibold">
                {latestLatency === null ? "—" : `${latestLatency} ms`}
              </Text>
            </HStack>
            {latencyValues.length > 0 ? (
              <Sparkline
                values={latencyValues}
                width={150}
                height={32}
                maxValue={500}
                ariaLabel={t("companion.connectionChartLabel")}
                emptyLabel={t("connection.waitingForHeartbeat")}
              />
            ) : (
              <Text fontSize="xs" color="gray.500">
                {t("connection.waitingForHeartbeat")}
              </Text>
            )}
            <Text fontSize="10px" color="gray.500">
              {t(`connection.quality.${connectionModel.quality}`)}
            </Text>
          </VStack>

          <VStack
            align="stretch"
            flex={1}
            minW={0}
            bg="whiteAlpha.50"
            borderWidth="1px"
            borderColor="whiteAlpha.100"
            borderRadius="xl"
            p={3}
            gap={2}
          >
            <Text fontSize="xs" fontWeight="semibold" color="gray.200">
              {t("companion.rhythmTitle")}
            </Text>
            {rhythm.textCount === 0 ? (
              <Text fontSize="xs" color="gray.500" lineHeight="1.4">
                {t("companion.noMessagesYet")}
              </Text>
            ) : (
              <VStack align="stretch" gap={2} role="img" aria-label={t("companion.rhythmChartLabel")}>
                <RhythmBar
                  label={t("companion.you")}
                  count={rhythm.humanCount}
                  share={rhythm.humanShare}
                  color="#60a5fa"
                />
                <RhythmBar
                  label={companionName}
                  count={rhythm.aiCount}
                  share={rhythm.aiShare}
                  color="#a78bfa"
                />
              </VStack>
            )}
            <Text fontSize="10px" color="gray.500">
              {rhythm.toolCount} {t("companion.toolUses")}
            </Text>
          </VStack>
        </HStack>
      </VStack>
    </Box>
  );
}
