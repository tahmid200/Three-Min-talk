import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BottomTabInset, MaxContentWidth, Spacing } from "@/constants/theme";
import { pickQuestion, type Question } from "@/lib/questions";
import { saveRecording } from "@/lib/recordings";
import { fetchRandomWord, pickOfflineWord, randomLocalWord } from "@/lib/words";

const DEFAULT_SEC = 180;
const MIN_SEC = 60;
const MAX_SEC = 300;
const STEP_SEC = 30;
const DURATION_KEY = "duration:v1";
const MODE_KEY = "wordMode:v1";
const PRACTICE_MODE_KEY = "practiceMode:v1";
const PROMPT_ZONE_HEIGHT = 190;
type Phase = "idle" | "recording" | "saving" | "done";
type PracticeMode = "word" | "question";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function Keep() {
  useKeepAwake();
  return null;
}

export default function PracticeScreen() {
  const [word, setWord] = useState(() => randomLocalWord());
  const [source, setSource] = useState<"online" | "offline">("offline");
  const [loadingWord, setLoadingWord] = useState(false);
  const [useOnline, setUseOnline] = useState(true);
  const [mode, setMode] = useState<PracticeMode>("word");
  const [question, setQuestion] = useState<Question | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [durationSec, setDurationSec] = useState(DEFAULT_SEC);
  const [remaining, setRemaining] = useState(DEFAULT_SEC);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const startedAt = useRef(0);
  const finishing = useRef(false);
  // What the user is practicing right now: a random word or an interview question.
  const prompt = mode === "word" ? word : (question?.text ?? "");

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setPhase("saving");
    try {
      const elapsed = Math.min(
        durationSec,
        Math.round((Date.now() - startedAt.current) / 1000),
      );
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      const uri = recorder.uri;
      if (!uri) throw new Error("No recording file was produced.");
      await saveRecording(uri, prompt, elapsed, mode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      setPhase("done");
    } catch (e) {
      Alert.alert(
        "Could not save recording",
        String(e instanceof Error ? e.message : e),
      );
      setPhase("idle");
    } finally {
      finishing.current = false;
    }
  }, [recorder, prompt, mode, durationSec]);

  // Timestamp-based countdown so it doesn't drift.
  useEffect(() => {
    if (phase !== "recording") return;
    const id = setInterval(() => {
      const left = Math.max(
        0,
        durationSec - Math.floor((Date.now() - startedAt.current) / 1000),
      );
      setRemaining(left);
      if (left === 0) finish();
    }, 250);
    return () => clearInterval(id);
  }, [phase, finish, durationSec]);

  const start = async () => {
    if (!prompt) return; // question still loading
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Microphone needed",
        "Allow microphone access to record your conversation.",
      );
      return;
    }
    try {
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = Date.now();
      setRemaining(durationSec);
      setPhase("recording");
    } catch (e) {
      Alert.alert(
        "Could not start recording",
        String(e instanceof Error ? e.message : e),
      );
    }
  };

  // Restore the saved online/offline preference once on startup.
  useEffect(() => {
    AsyncStorage.getItem(MODE_KEY)
      .then((v) => {
        if (v === "offline") setUseOnline(false);
      })
      .catch(() => {});
  }, []);

  // Restore the saved Random Word / Interview Questions choice once on startup.
  useEffect(() => {
    AsyncStorage.getItem(PRACTICE_MODE_KEY)
      .then((v) => {
        if (v === "question") setMode("question");
      })
      .catch(() => {});
  }, []);

  const loadQuestion = async () => {
    setQuestion(await pickQuestion(question?.id));
  };

  // Load the first question whenever question mode is active and none is showing yet.
  useEffect(() => {
    if (mode === "question" && !question) {
      pickQuestion().then(setQuestion).catch(() => {});
    }
  }, [mode, question]);

  const selectMode = (next: PracticeMode) => {
    if (next === mode || phase !== "idle") return;
    setMode(next);
    AsyncStorage.setItem(PRACTICE_MODE_KEY, next).catch(() => {});
  };

  const newPrompt = () => (mode === "question" ? loadQuestion() : newWord());

  const newWord = async (online: boolean = useOnline) => {
    if (loadingWord) return;
    setLoadingWord(true);
    try {
      if (online) {
        const result = await fetchRandomWord(word);
        setWord(result.word);
        setSource(result.source);
      } else {
        setWord(await pickOfflineWord(word));
        setSource("offline");
      }
    } finally {
      setLoadingWord(false);
    }
  };

  const toggleOnline = (value: boolean) => {
    setUseOnline(value);
    AsyncStorage.setItem(MODE_KEY, value ? "online" : "offline").catch(
      () => {},
    );
    newWord(value);
  };

  // Restore the saved conversation length once on startup.
  useEffect(() => {
    AsyncStorage.getItem(DURATION_KEY)
      .then((v) => {
        const n = Number(v);
        if (n >= MIN_SEC && n <= MAX_SEC && n % STEP_SEC === 0) {
          setDurationSec(n);
          setRemaining(n);
        }
      })
      .catch(() => {});
  }, []);

  const changeDuration = (delta: number) => {
    if (phase !== "idle") return;
    const next = Math.min(MAX_SEC, Math.max(MIN_SEC, durationSec + delta));
    if (next === durationSec) return;
    setDurationSec(next);
    setRemaining(next);
    AsyncStorage.setItem(DURATION_KEY, String(next)).catch(() => {});
  };

  const reset = () => {
    setRemaining(durationSec);
    setPhase("idle");
    newPrompt();
  };

  const recording = phase === "recording";

  return (
    <ThemedView style={styles.container}>
      {recording && <Keep />}
      <SafeAreaView style={styles.safe}>
        <View style={styles.modeButtons}>
          <ModeButton
            label="Random Word"
            selected={mode === "word"}
            disabled={phase !== "idle"}
            onPress={() => selectMode("word")}
          />
          <ModeButton
            label="Interview Questions"
            selected={mode === "question"}
            disabled={phase !== "idle"}
            onPress={() => selectMode("question")}
          />
        </View>
        <View style={styles.center}>
        {/* Fixed-height prompt area: keeps the timer and buttons at the same
            vertical position in both modes, whatever the question length. */}
        <View style={styles.promptZone}>
        <ThemedText type="small" themeColor="textSecondary">
          {mode === "word" ? "Talk about…" : "Answer this question…"}
        </ThemedText>
        {mode === "question" && (
          <View style={styles.questionBox}>
            <ThemedText
              type="subtitle"
              style={styles.question}
              numberOfLines={4}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {question?.text ?? "Loading…"}
            </ThemedText>
          </View>
        )}
        {mode === "word" && (
        <>
        <ThemedText
          type="title"
          style={styles.word}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {word}
        </ThemedText>
        <View
          style={styles.sourceRow}
          accessible
          accessibilityLabel={
            loadingWord
              ? "Fetching a new word"
              : source === "online"
                ? "Word from online source"
                : "Word from offline list"
          }
        >
          <ThemedText type="small" themeColor="textSecondary">
            {loadingWord
              ? "Fetching a new word..."
              : source === "online"
                ? "Random word (online)"
                : "From offline list"}
          </ThemedText>
          <View
            style={[
              styles.sourceDot,
              {
                backgroundColor:
                  !loadingWord && source === "online" ? "#30a46c" : "#8b8d98",
              },
            ]}
          />
        </View>

        <View style={styles.modeRow}>
          <ThemedText type="small" themeColor="textSecondary">
            Offline
          </ThemedText>
          <Switch
            value={useOnline}
            onValueChange={toggleOnline}
            disabled={phase !== "idle" || loadingWord}
            trackColor={{ false: "#8b8d98", true: "#30a46c" }}
            accessibilityLabel="Get words from online source"
          />
          <ThemedText type="small" themeColor="textSecondary">
            Online
          </ThemedText>
        </View>
        </>
        )}
        </View>

        <View style={styles.timerRow}>
          <StepButton
            label="−"
            accessibilityLabel="Decrease time by 30 seconds"
            visible={phase === "idle"}
            disabled={durationSec <= MIN_SEC}
            onPress={() => changeDuration(-STEP_SEC)}
          />
          <ThemedText style={styles.timer}>{fmt(remaining)}</ThemedText>
          <StepButton
            label="+"
            accessibilityLabel="Increase time by 30 seconds"
            visible={phase === "idle"}
            disabled={durationSec >= MAX_SEC}
            onPress={() => changeDuration(STEP_SEC)}
          />
        </View>
        {recording && (
          <View style={styles.liveRow}>
            <View style={styles.dot} />
            <ThemedText type="small">Recording</ThemedText>
          </View>
        )}
        {phase === "done" && (
          <ThemedText type="small">Saved! Find it in Recordings.</ThemedText>
        )}
        {phase === "saving" && <ThemedText type="small">Saving…</ThemedText>}

        <View style={styles.actions}>
          {phase === "idle" && (
            <>
              <Btn label="Start Conversation" onPress={start} primary />
              <Btn
                label={
                  mode === "question"
                    ? "New Question"
                    : loadingWord
                      ? "Loading..."
                      : "New Word"
                }
                onPress={() => newPrompt()}
              />
            </>
          )}
          {recording && <Btn label="Finish Early" onPress={finish} />}
          {phase === "done" && (
            <Btn label="Practice Again" onPress={reset} primary />
          )}
        </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

/** Round +/- button beside the timer. Hidden (but still taking space) outside idle, so the timer doesn't shift. */
function StepButton({
  label,
  accessibilityLabel,
  visible,
  disabled,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  visible: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!visible || disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "yes" : "no-hide-descendants"}
      hitSlop={6}
      style={({ pressed }) => [
        styles.stepButton,
        { opacity: !visible ? 0 : disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      <ThemedText style={styles.stepLabel}>{label}</ThemedText>
    </Pressable>
  );
}

function ModeButton({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.modeButton,
        selected ? styles.btnPrimary : styles.btnSecondary,
        (pressed || (disabled && !selected)) && { opacity: 0.6 },
      ]}
    >
      <ThemedText
        type="smallBold"
        style={selected ? { color: "#fff" } : undefined}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

function Btn({
  label,
  onPress,
  primary,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        primary ? styles.btnPrimary : styles.btnSecondary,
        pressed && { opacity: 0.7 },
      ]}
    >
      <ThemedText
        type="smallBold"
        style={primary ? { color: "#fff" } : undefined}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center" },
  safe: {
    flex: 1,
    width: "100%",
    maxWidth: MaxContentWidth,
    alignItems: "center",
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.three,
  },
  modeButtons: {
    flexDirection: "row",
    width: "100%",
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  center: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.three,
  },
  // Tall enough for the Random Word block (caption, word, source row, switch),
  // including Android's larger Switch.
  promptZone: {
    height: PROMPT_ZONE_HEIGHT,
    width: "100%",
    alignItems: "center",
    // Top-aligned so the word and the question both start right under the caption.
    justifyContent: "flex-start",
    gap: Spacing.three,
  },
  // Zone height minus the caption line (20) and the gap (16).
  questionBox: {
    height: PROMPT_ZONE_HEIGHT - 20 - Spacing.three,
    width: "100%",
    justifyContent: "flex-start",
  },
  question: { textAlign: "center", fontSize: 28, lineHeight: 36 },
  word: { textAlign: "center", textTransform: "capitalize" },
  timer: {
    fontSize: 72,
    fontWeight: "300",
    fontVariant: ["tabular-nums"],
    lineHeight: 84,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(128,128,128,0.18)",
  },
  stepLabel: { fontSize: 26, lineHeight: 30, fontWeight: "500" },
  modeRow: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
  sourceRow: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
  sourceDot: { width: 8, height: 8, borderRadius: 4 },
  liveRow: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#e5484d" },
  actions: { width: "100%", gap: Spacing.three, marginTop: Spacing.four },
  btn: { paddingVertical: 16, borderRadius: 14, alignItems: "center" },
  btnPrimary: { backgroundColor: "#3c87f7" },
  btnSecondary: { backgroundColor: "rgba(128,128,128,0.18)" },
});
