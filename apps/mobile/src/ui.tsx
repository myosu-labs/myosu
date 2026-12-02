import { router } from "expo-router";
import { ReactNode, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
declare module "react-native" {
  interface ViewStyle {
    backdropFilter?: string;
  }
}

import { direction } from "./format";
import { IconArrow, IconBack, IconBell, IconChat, IconExplore, IconHome, IconSearch, IconStar, StatusGlyphs } from "./icons";
import { css, fontFamily, px } from "./theme";

type Weight = 400 | 500 | 600 | 700;

const lineHeightFor: Record<number, number> = {
  32: px("--line-height-display-lg"),
  28: px("--line-height-display-md"),
  24: px("--line-height-display-sm"),
  20: px("--line-height-title-lg"),
  17: px("--line-height-title-md"),
  16: px("--line-height-body-lg"),
  15: px("--line-height-title-sm"),
  14: px("--line-height-body-md"),
  13: px("--line-height-body-sm"),
};

function trackingFor(size: number): number {
  if (size >= 32) return -0.04;
  if (size === 16 || size <= 14) return -0.02;
  return -0.03;
}

export function T({
  children,
  size = px("--font-size-body-md"),
  weight = 400,
  color = css["--text-primary"],
  style,
}: {
  children: ReactNode;
  size?: number;
  weight?: Weight;
  color?: string;
  style?: object;
}) {
  return (
    <Text
      style={[
        {
          fontFamily: fontFamily(weight),
          fontWeight: "normal",
          fontSize: size,
          lineHeight: lineHeightFor[size] ?? Math.round(size * 1.4),
          letterSpacing: size * trackingFor(size),
          color,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Phone({ header, children, dock }: { header?: ReactNode; children: ReactNode; dock?: ReactNode }) {
  return (
    <View style={styles.stage}>
      <View style={styles.phone}>
        <View style={styles.status}>
          <T size={px("--font-size-title-sm")} weight={600}>
            14:10
          </T>
          <StatusGlyphs />
        </View>
        {header}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {dock ? (
          <View style={styles.dock}>
            {dock}
            <View style={styles.indicator} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function BrandHeader({ trailing }: { trailing?: ReactNode }) {
  return (
    <View style={styles.header}>
      <T size={px("--font-size-title-lg")} weight={700}>
        묘수
      </T>
      {trailing ?? <IconButton label="알림" icon={<IconBell />} />}
    </View>
  );
}

export function IconButton({ label, icon, onPress }: { label: string; icon: ReactNode; onPress?: () => void }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={styles.iconBtn}>
      {icon}
    </Pressable>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityLabel="뒤로" onPress={onPress} style={styles.fab}>
      <IconBack />
    </Pressable>
  );
}

export function PushHeader({ title, sub, onBack, trailing }: { title: string; sub?: string; onBack: () => void; trailing?: ReactNode }) {
  return (
    <View style={styles.header}>
      <BackButton onPress={onBack} />
      <View style={styles.titleBlock}>
        <T size={px("--font-size-title-md")} weight={600}>
          {title}
        </T>
        {sub ? (
          <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
            {sub}
          </T>
        ) : null}
      </View>
      <View style={{ minWidth: px("--fab-size"), alignItems: "flex-end" }}>{trailing}</View>
    </View>
  );
}

export function DateLabel({ children }: { children: string }) {
  return (
    <T size={px("--font-size-body-sm")} weight={500} color={css["--text-secondary"]} style={{ marginBottom: px("--space-2") }}>
      {children}
    </T>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <T size={px("--section-title-size")} weight={700} style={{ marginTop: px("--space-1"), marginBottom: px("--space-4") }}>
      {children}
    </T>
  );
}

export function SectionRow({ title, side, first }: { title: string; side?: string; first?: boolean }) {
  return (
    <View style={[styles.sectionRow, { marginTop: first ? px("--space-2") : px("--section-gap") }]}>
      <T size={px("--section-title-size")} weight={700}>
        {title}
      </T>
      {side ? (
        <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]}>
          {side}
        </T>
      ) : null}
    </View>
  );
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const body = <View style={styles.card}>{children}</View>;
  if (!onPress) return body;
  return <Pressable onPress={onPress}>{body}</Pressable>;
}

export function Period({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable accessibilityState={{ selected: active === true }} onPress={onPress} style={[styles.period, active ? styles.periodActive : null]}>
      <T size={px("--font-size-body-sm")} weight={active ? 600 : 500} color={active ? css["--island-v-glass-text-active"] : css["--island-v-glass-text-muted"]}>
        {label}
      </T>
    </Pressable>
  );
}

export function GlassTrack({ children }: { children: ReactNode }) {
  return <View style={[styles.glassTrack, glassBlur]}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected ? { backgroundColor: css["--chip-bg-selected"] } : null]}
    >
      <T size={px("--chip-font-size")} weight={500} color={selected ? css["--chip-text-selected"] : css["--chip-text"]}>
        {label}
      </T>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  secure,
  placeholder,
}: {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  secure?: boolean;
  placeholder?: string;
}) {
  return (
    <View style={{ gap: px("--field-label-gap"), marginBottom: px("--space-3") }}>
      {label ? (
        <T size={px("--font-size-body-sm")} weight={500} color={css["--field-label"]}>
          {label}
        </T>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secure}
        placeholder={placeholder}
        placeholderTextColor={css["--field-placeholder"]}
        autoCapitalize="none"
        style={styles.field}
      />
    </View>
  );
}

export function Button({ label, onPress, disabled, block = true }: { label: string; onPress: () => void; disabled?: boolean; block?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, block ? { alignSelf: "stretch" } : { alignSelf: "flex-start", paddingHorizontal: px("--btn-padding-x-lg") }, disabled ? { backgroundColor: css["--btn-primary-bg-disabled"] } : null]}
    >
      <T size={px("--btn-font-lg")} weight={600} color={disabled ? css["--btn-primary-text-disabled"] : css["--btn-primary-text"]}>
        {label}
      </T>
    </Pressable>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.errorBox}>
      <T size={px("--font-size-body-sm")} weight={500} color={css["--feedback-error"]}>
        {message}
      </T>
    </View>
  );
}

export function Loading() {
  return <ActivityIndicator color={css["--brand-default"]} style={{ marginVertical: px("--space-8") }} />;
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <T size={px("--font-size-title-sm")} weight={600}>
        {title}
      </T>
      <T size={px("--font-size-body-sm")} weight={500} color={css["--text-secondary"]}>
        {body}
      </T>
    </View>
  );
}

export function Skeleton({ height = 72 }: { height?: number }) {
  return <View style={[styles.skeleton, { height }]} />;
}

export function ChangeText({ text, tone, size = "sm" }: { text: string; tone: "up" | "down" | "flat"; size?: "sm" | "md" }) {
  const color = tone === "up" ? css["--price-up"] : tone === "down" ? css["--price-down"] : css["--price-unchanged"];
  const font = size === "md" ? px("--change-font-md") : px("--change-font-sm");
  return (
    <T size={font} weight={600} color={color}>
      {text}
    </T>
  );
}

export function toneOf(raw: string | null): "up" | "down" | "flat" {
  return direction(raw);
}

const tabs = [
  { id: "home", label: "홈", href: "/home", icon: IconHome },
  { id: "explore", label: "탐색", href: "/explore", icon: IconExplore },
  { id: "chat", label: "묘수", href: "/chat", icon: IconChat },
  { id: "hypothesis", label: "내 가설", href: "/hypothesis", icon: IconStar },
] as const;

export type TabId = (typeof tabs)[number]["id"];

export type DockMode = "tabs" | "composer" | "order";

export function dockMode(path: string): DockMode | "hidden" {
  const parts = path.split("?")[0].split("/").filter(Boolean);
  if (parts.includes("stock")) return "order";
  if (parts.includes("chat")) return "composer";
  if (parts.includes("home") || parts.includes("explore") || parts.includes("hypothesis")) return "tabs";
  return "hidden";
}

const pillSpring = { damping: 18, stiffness: 230, mass: 0.72 };
const morphSpring = { damping: 14, stiffness: 170, mass: 0.8 };
const composerSpring = { damping: 20, stiffness: 70, mass: 1.15 };
const islandBorder = 1;
const glassInset = 5;
const glassFill = "rgba(255,255,255,0.72)";
const glassFillSolid = "rgba(255,255,255,0.92)";
const glassBorder = "rgba(255,255,255,0.88)";
const glassPill = "rgba(255,255,255,0.88)";
const glassShadow = "0 12px 40px rgba(0,0,0,0.16), 0 4px 12px rgba(0,0,0,0.06)";
const glassHighlight = "inset 0 1px 0 rgba(255,255,255,0.95)";
const glassBlur =
  Platform.OS === "web"
    ? { backdropFilter: "blur(28px) saturate(180%)" }
    : null;

type TabFrame = { x: number; y: number; width: number; height: number };

function nearly(a: TabFrame, b: TabFrame): boolean {
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
}

export function tabFromPath(path: string): TabId {
  const parts = path.split("?")[0].split("/").filter(Boolean);
  for (const part of parts) {
    if (part === "home" || part === "explore" || part === "chat" || part === "hypothesis") return part;
  }
  return "home";
}

export function usePrefersReducedMotion(): boolean {
  const initial = useReducedMotion();
  const [reduced, setReduced] = useState(initial);

  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined" && typeof window.matchMedia === "function") {
      const media = window.matchMedia("(prefers-reduced-motion: reduce)");
      const apply = () => setReduced(media.matches);
      apply();
      media.addEventListener("change", apply);
      return () => media.removeEventListener("change", apply);
    }
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

function lead(t: number, delay: number): number {
  "worklet";
  if (t <= delay) return 0;
  return (t - delay) / (1 - delay);
}

function fadeIn(t: number, start: number, span: number): number {
  "worklet";
  return Math.min(Math.max((t - start) / span, 0), 1);
}

function MorphPiece({
  index,
  open,
  tabW,
  rowH,
  rowW,
  originX,
  originY,
  icon: Icon,
  label,
  composerMode,
  draft,
  onDraft,
}: {
  index: number;
  open: SharedValue<number>;
  tabW: SharedValue<number>;
  rowH: SharedValue<number>;
  rowW: SharedValue<number>;
  originX: SharedValue<number>;
  originY: SharedValue<number>;
  icon: typeof IconHome;
  label: string;
  composerMode: boolean;
  draft: string;
  onDraft: (value: string) => void;
}) {
  const shape = useAnimatedStyle(() => {
    const t = open.value;
    const width0 = tabW.value;
    const height0 = rowH.value;
    const send = height0;
    const gap = 8;
    const inputW = Math.max(send, rowW.value - gap - send);
    const sendX = rowW.value - send;
    const appear = fadeIn(t, 0, 0.08);
    if (index === 0) {
      return {
        opacity: appear,
        width: Math.max(12, width0 + (inputW - width0) * t),
        height: height0,
        transform: [{ translateX: originX.value }, { translateY: originY.value }],
        zIndex: 2,
      };
    }
    const u = lead(t, (index - 1) * 0.12);
    const startX = originX.value + index * width0;
    const width = Math.max(12, width0 + (send - width0) * u);
    const merged = fadeIn(u, 0.62, 0.28);
    return {
      opacity: appear * (index === 3 ? 1 : 1 - merged),
      width,
      height: height0,
      transform: [{ translateX: startX + (sendX - startX) * u }, { translateY: originY.value }],
      zIndex: index + 2,
    };
  });
  const fillStyle = useAnimatedStyle(() => ({ opacity: 1 }));
  const iconStyle = useAnimatedStyle(() => {
    const t = open.value;
    const u = index === 0 ? t : lead(t, (index - 1) * 0.12);
    const opacity = 1 - fadeIn(u, 0, index === 0 ? 0.2 : 0.42);
    if (index !== 0) return { opacity };
    return { opacity, position: "absolute" as const, left: 0, top: 0, bottom: 0, width: tabW.value };
  });
  const fieldStyle = useAnimatedStyle(() => ({ opacity: index === 0 ? fadeIn(open.value, 0.16, 0.3) : 0 }));
  const sendStyle = useAnimatedStyle(() => {
    const shown = index === 3 ? fadeIn(lead(open.value, 0.24), 0.55, 0.35) : 0;
    return { opacity: shown, transform: [{ scale: 0.72 + 0.28 * shown }] };
  });
  const piecePointer = composerMode && (index === 0 || index === 3) ? "auto" : "none";
  return (
    <Animated.View pointerEvents={piecePointer} style={[styles.piece, shape]}>
      <Animated.View pointerEvents="none" style={[styles.pieceFill, fillStyle]} />
      <Animated.View pointerEvents="none" aria-hidden style={[styles.pieceIcon, iconStyle]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon color={css["--island-v-glass-text-muted"]} />
        <T size={px("--font-size-body-sm")} weight={500} color={css["--island-v-glass-text-muted"]}>
          {label}
        </T>
      </Animated.View>
      {index === 0 ? (
        <Animated.View pointerEvents={composerMode ? "auto" : "none"} aria-hidden={!composerMode} style={[styles.pieceField, fieldStyle]} importantForAccessibility={composerMode ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={!composerMode}>
          <TextInput
            accessibilityLabel="묘수에게 물어보기"
            aria-hidden={!composerMode}
            editable={composerMode}
            tabIndex={composerMode ? 0 : -1}
            value={draft}
            onChangeText={onDraft}
            placeholder="묘수에게 물어보기"
            placeholderTextColor={css["--island-placeholder"]}
            style={styles.pieceInput}
          />
        </Animated.View>
      ) : null}
      {index === 3 ? (
        <Animated.View pointerEvents={composerMode ? "box-none" : "none"} aria-hidden={!composerMode} style={[styles.pieceSend, sendStyle]} accessibilityElementsHidden={!composerMode} importantForAccessibility={composerMode ? "auto" : "no-hide-descendants"}>
          <Pressable accessibilityRole="button" accessibilityLabel="보내기" aria-hidden={!composerMode} focusable={composerMode} tabIndex={composerMode ? 0 : -1} style={styles.pieceSendHit}>
            <Image source={require("../assets/icon/avatar-catface-24.png")} style={{ width: px("--chat-send-icon-size"), height: px("--chat-send-icon-size") }} />
          </Pressable>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export function TabIsland({
  current,
  onHeight,
  composerOpen,
  composerMode,
}: {
  current: TabId;
  onHeight?: (height: number) => void;
  composerOpen: SharedValue<number>;
  composerMode: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const frames = useRef<Partial<Record<TabId, TabFrame>>>({});
  const placed = useRef<{ id: TabId; frame: TabFrame } | null>(null);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const progress = useSharedValue(1);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const fromW = useSharedValue(0);
  const fromH = useSharedValue(0);
  const toX = useSharedValue(0);
  const toY = useSharedValue(0);
  const toW = useSharedValue(0);
  const toH = useSharedValue(0);

  const [draft, setDraft] = useState("");
  const tabW = useSharedValue(0);
  const rowH = useSharedValue(0);
  const rowW = useSharedValue(0);
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);
  const pillStyle = useAnimatedStyle(() => {
    const t = progress.value;
    const x = fromX.value + (toX.value - fromX.value) * t;
    const y = fromY.value + (toY.value - fromY.value) * t;
    const width = fromW.value + (toW.value - fromW.value) * t;
    const height = fromH.value + (toH.value - fromH.value) * t;
    const travel = Math.min(Math.max(t, 0), 1);
    const distance = Math.abs(toX.value - fromX.value);
    const stretch = Math.sin(travel * Math.PI) * Math.min(distance * 0.35, 48);
    const hide = fadeIn(composerOpen.value, 0, 0.1);
    return {
      opacity: (width > 0 ? 1 : 0) * (1 - hide),
      width: Math.max(0, width + stretch),
      height,
      transform: [{ translateX: x - stretch / 2 }, { translateY: y }],
    };
  });
  const rowStyle = useAnimatedStyle(() => ({ opacity: 1 - fadeIn(composerOpen.value, 0, 0.1) }));

  useEffect(() => {
    const frame = frames.current[current];
    if (!frame) return;
    const previous = placed.current;
    if (previous && previous.id === current && nearly(previous.frame, frame)) return;
    placed.current = { id: current, frame };
    const animate = previous != null && previous.id !== current && !reduced;
    if (!animate) {
      cancelAnimation(progress);
      fromX.value = frame.x;
      fromY.value = frame.y;
      fromW.value = frame.width;
      fromH.value = frame.height;
      toX.value = frame.x;
      toY.value = frame.y;
      toW.value = frame.width;
      toH.value = frame.height;
      progress.value = 1;
      return;
    }
    const t = progress.value;
    fromX.value = fromX.value + (toX.value - fromX.value) * t;
    fromY.value = fromY.value + (toY.value - fromY.value) * t;
    fromW.value = fromW.value + (toW.value - fromW.value) * t;
    fromH.value = fromH.value + (toH.value - fromH.value) * t;
    toX.value = frame.x;
    toY.value = frame.y;
    toW.value = frame.width;
    toH.value = frame.height;
    cancelAnimation(progress);
    progress.value = 0;
    progress.value = withSpring(1, pillSpring);
  }, [current, fromH, fromW, fromX, fromY, layoutVersion, progress, reduced, toH, toW, toX, toY]);

  return (
    <View
      accessibilityLabel={composerMode ? undefined : "하단 탐색"}
      accessibilityRole={composerMode ? undefined : "tablist"}
      onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
      style={styles.island}
    >
      <Animated.View pointerEvents="none" style={[styles.pill, pillStyle]} />
      <Animated.View pointerEvents={composerMode ? "none" : "auto"} style={[styles.tabRow, rowStyle]} accessibilityElementsHidden={composerMode} aria-hidden={composerMode} importantForAccessibility={composerMode ? "no-hide-descendants" : "auto"}>
      {tabs.map((tab) => {
        const active = tab.id === current;
        const color = active ? css["--island-v-glass-text-active"] : css["--island-v-glass-text-muted"];
        return (
          <Pressable
            key={tab.id}
            accessibilityLabel={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            aria-hidden={composerMode}
            aria-selected={active}
            focusable={!composerMode}
            tabIndex={composerMode ? -1 : 0}
            onLayout={(event) => {
              const { x, y, width, height } = event.nativeEvent.layout;
              const next = { x, y, width, height };
              const prev = frames.current[tab.id];
              if (prev && nearly(prev, next)) return;
              frames.current[tab.id] = next;
              if (tab.id === "home") {
                originX.value = x;
                originY.value = y;
                tabW.value = width;
                rowH.value = height;
                rowW.value = width * tabs.length;
              }
              setLayoutVersion((version) => version + 1);
            }}
            onPress={() => router.push(tab.href)}
            style={styles.tab}
          >
            <tab.icon color={color} />
            <T size={px("--font-size-body-sm")} weight={active ? 600 : 500} color={color}>
              {tab.label}
            </T>
          </Pressable>
        );
      })}
      </Animated.View>
      {tabs.map((tab, index) => (
        <MorphPiece
          key={tab.id}
          index={index}
          open={composerOpen}
          tabW={tabW}
          rowH={rowH}
          rowW={rowW}
          originX={originX}
          originY={originY}
          icon={tab.icon}
          label={tab.label}
          composerMode={composerMode}
          draft={draft}
          onDraft={setDraft}
        />
      ))}
    </View>
  );
}

const modeIndex = { tabs: 0, composer: 1, order: 2 } as const;

type MorphSize = { w: number; h: number; r: number };

function sameSize(a: MorphSize, b: MorphSize): boolean {
  return Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5 && Math.abs(a.r - b.r) < 0.5;
}

function morphOpacity(index: number, t: number, source: number, destination: number): number {
  "worklet";
  if (index === 1) return 0;
  const chatPair = (source === 0 || source === 1) && (destination === 0 || destination === 1);
  if (index === 0) {
    if (source === destination) return destination === 2 ? 0 : 1;
    if (chatPair) return 1;
    if (destination === 2) return 1 - Math.min(Math.max(t / 0.42, 0), 1);
    return Math.min(Math.max((t - 0.28) / 0.72, 0), 1);
  }
  if (source === destination) return destination === 2 ? 1 : 0;
  if (destination === 2) return Math.min(Math.max((t - 0.28) / 0.72, 0), 1);
  if (source === 2) return 1 - Math.min(Math.max(t / 0.42, 0), 1);
  return 0;
}

export function MorphDock({ mode, tab }: { mode: DockMode; tab: TabId }) {
  const reduced = usePrefersReducedMotion();
  const [note, setNote] = useState<string | null>(null);
  const [slotWidth, setSlotWidth] = useState(0);
  const [orderWidth, setOrderWidth] = useState(0);
  const [tabHeight, setTabHeight] = useState(66);
  const placed = useRef<{ mode: DockMode; size: MorphSize } | null>(null);
  const progress = useSharedValue(1);
  const composerOpen = useSharedValue(mode === "composer" ? 1 : 0);
  const fromMode = useSharedValue(modeIndex[mode]);
  const toMode = useSharedValue(modeIndex[mode]);
  const fromW = useSharedValue(0);
  const fromH = useSharedValue(0);
  const fromR = useSharedValue(px("--radius-island"));
  const toW = useSharedValue(0);
  const toH = useSharedValue(0);
  const toR = useSharedValue(px("--radius-island"));

  const shape = useAnimatedStyle(() => {
    const t = progress.value;
    const orderMove = fromMode.value === 2 || toMode.value === 2;
    const travel = Math.sin(Math.min(Math.max(t, 0), 1) * Math.PI) * (orderMove ? 1 : 0);
    const height = Math.max(48, fromH.value + (toH.value - fromH.value) * t + travel * 16);
    return {
      width: Math.max(48, fromW.value + (toW.value - fromW.value) * t + travel * 28),
      height,
      borderRadius: height / 2,
    };
  });

  const tabsStyle = useAnimatedStyle(() => ({ opacity: morphOpacity(0, progress.value, fromMode.value, toMode.value), transform: [{ scale: 0.92 + 0.08 * morphOpacity(0, progress.value, fromMode.value, toMode.value) }] }));
  const orderStyle = useAnimatedStyle(() => ({ opacity: morphOpacity(2, progress.value, fromMode.value, toMode.value), transform: [{ scale: 0.92 + 0.08 * morphOpacity(2, progress.value, fromMode.value, toMode.value) }] }));

  function targetSize(): MorphSize {
    const height = mode === "order" ? px("--island-height") : tabHeight + islandBorder * 2;
    const width = mode === "order" ? Math.max(orderWidth, 48) + islandBorder * 2 : slotWidth;
    return { w: width, h: height, r: height / 2 };
  }

  useEffect(() => {
    if (slotWidth <= 0) return;
    if (mode === "order" && orderWidth <= 0) return;
    const next = targetSize();
    const previous = placed.current;
    if (previous && previous.mode === mode && sameSize(previous.size, next)) return;
    const animate = previous != null && previous.mode !== mode && !reduced;
    placed.current = { mode, size: next };
    if (!animate) {
      cancelAnimation(progress);
      fromMode.value = modeIndex[mode];
      toMode.value = modeIndex[mode];
      fromW.value = next.w;
      fromH.value = next.h;
      fromR.value = next.r;
      toW.value = next.w;
      toH.value = next.h;
      toR.value = next.r;
      progress.value = 1;
      cancelAnimation(composerOpen);
      composerOpen.value = mode === "composer" ? 1 : 0;
      return;
    }
    const t = progress.value;
    const travel = Math.sin(Math.min(Math.max(t, 0), 1) * Math.PI);
    const seenWidth = fromW.value + (toW.value - fromW.value) * t + travel * 28;
    const seenHeight = fromH.value + (toH.value - fromH.value) * t + travel * 16;
    fromW.value = seenWidth;
    fromH.value = seenHeight;
    fromR.value = seenHeight / 2;
    toW.value = next.w;
    toH.value = next.h;
    toR.value = next.r;
    fromMode.value = toMode.value;
    toMode.value = modeIndex[mode];
    cancelAnimation(progress);
    progress.value = 0;
    progress.value = withSpring(1, morphSpring);
    const chatPair = previous != null && ((previous.mode === "tabs" && mode === "composer") || (previous.mode === "composer" && mode === "tabs"));
    if (chatPair && !reduced) {
      composerOpen.value = withSpring(mode === "composer" ? 1 : 0, composerSpring);
      return;
    }
    if (!(previous?.mode === "composer" && mode === "order")) {
      cancelAnimation(composerOpen);
      composerOpen.value = mode === "composer" ? 1 : 0;
    }
  }, [composerOpen, fromH, fromMode, fromR, fromW, mode, orderWidth, progress, reduced, slotWidth, tabHeight, toH, toMode, toR, toW]);

  const innerWidth = Math.max(slotWidth - islandBorder * 2, 0);
  const composerInner = px("--island-height") - islandBorder * 2;

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.dockHost]}>
      <View pointerEvents="box-none" style={styles.dockPhone}>
        <View pointerEvents="box-none" style={styles.dock}>
          <View
            pointerEvents="box-none"
            style={styles.morphSlot}
            onLayout={(event) => {
              const next = event.nativeEvent.layout.width;
              setSlotWidth((currentWidth) => (Math.abs(currentWidth - next) < 0.5 ? currentWidth : next));
            }}
          >
            {mode === "order" && note ? (
              <View pointerEvents="none" style={styles.orderNote}>
                <T size={px("--font-size-body-sm")} weight={500} color={css["--text-secondary"]}>
                  {note}
                </T>
              </View>
            ) : null}
            <Animated.View pointerEvents="box-none" style={[styles.morphShadow, shape]}>
              <Animated.View style={[styles.morphFace, glassBlur, shape]}>
                <Animated.View
                  pointerEvents={mode === "order" ? "none" : "box-none"}
                  style={[styles.morphLayer, { width: innerWidth, height: tabHeight, marginLeft: -innerWidth / 2, marginTop: -tabHeight / 2 }, tabsStyle]}
                  accessibilityElementsHidden={mode === "order"}
                  importantForAccessibility={mode === "order" ? "no-hide-descendants" : "auto"}
                >
                  <TabIsland
                    current={mode === "composer" ? "home" : tab}
                    composerOpen={composerOpen}
                    composerMode={mode === "composer"}
                    onHeight={(height) => setTabHeight((currentHeight) => (Math.abs(currentHeight - height) < 0.5 ? currentHeight : height))}
                  />
                </Animated.View>
                <Animated.View
                  pointerEvents="box-none"
                  style={[styles.morphLayer, { width: innerWidth, height: composerInner, marginLeft: -innerWidth / 2, marginTop: -composerInner / 2, alignItems: "center", justifyContent: "center" }, orderStyle]}
                  accessibilityElementsHidden={mode !== "order"}
                  importantForAccessibility={mode === "order" ? "auto" : "no-hide-descendants"}
                >
                  <OrderIsland
                    bare
                    onPress={() => setNote("모의 주문은 다음 단계예요. 지금은 주문을 만들지 않습니다.")}
                  />
                </Animated.View>
              </Animated.View>
            </Animated.View>
          </View>
          <View pointerEvents="none" style={styles.orderMeasure}>
            <OrderIsland bare onLayout={(event) => {
              const next = event.nativeEvent.layout.width;
              setOrderWidth((currentWidth) => (Math.abs(currentWidth - next) < 0.5 ? currentWidth : next));
            }} />
          </View>
          <View style={styles.indicator} />
        </View>
      </View>
    </View>
  );
}

export function OrderIsland({
  onPress,
  bare = false,
  onLayout,
}: {
  onPress?: () => void;
  bare?: boolean;
  onLayout?: (event: { nativeEvent: { layout: { width: number; height: number } } }) => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="모의투자 주문" onPress={onPress} onLayout={onLayout} style={bare ? styles.orderBare : styles.orderIsland}>
      <T size={px("--font-size-title-sm")} weight={700}>
        모의투자 주문
      </T>
      <View style={styles.orderCta}>
        <IconArrow />
      </View>
    </Pressable>
  );
}

export function Segment({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={[styles.seg, glassBlur]}>
      {items.map((item) => {
        const active = item.id === value;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: active }}
            aria-selected={active}
            onPress={() => onChange(item.id)}
            style={[styles.segItem, active ? styles.segActive : null]}
          >
            <T size={px("--font-size-body-md")} weight={active ? 600 : 500} color={active ? css["--island-v-glass-text-active"] : css["--island-v-glass-text-muted"]}>
              {item.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export { IconSearch };

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: css["--bg-subtle"], alignItems: "center" },
  phone: { flex: 1, width: "100%", maxWidth: px("--phone-width"), backgroundColor: css["--bg-default"] },
  scroll: { paddingBottom: px("--phone-dock-space") + px("--space-8") },
  dockHost: { alignItems: "center" },
  dockPhone: { flex: 1, width: "100%", maxWidth: px("--phone-width") },
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: px("--island-inset"),
    paddingBottom: px("--island-bottom"),
    paddingTop: px("--space-1"),
    backgroundColor: "transparent",
    alignItems: "stretch",
  },
  indicator: {
    alignSelf: "center",
    width: px("--home-indicator-width"),
    height: px("--home-indicator-height"),
    borderRadius: px("--home-indicator-radius"),
    backgroundColor: css["--home-indicator"],
    marginTop: px("--home-indicator-gap"),
  },
  header: {
    height: px("--phone-header-height"),
    paddingHorizontal: px("--phone-header-pad-x"),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleBlock: { flex: 1, alignItems: "center" },
  iconBtn: {
    width: px("--icon-btn-size"),
    height: px("--icon-btn-size"),
    borderRadius: px("--icon-btn-radius"),
    backgroundColor: css["--icon-btn-bg"],
    alignItems: "center",
    justifyContent: "center",
  },
  status: {
    height: px("--phone-status-height"),
    paddingTop: px("--phone-status-pad-top"),
    paddingHorizontal: px("--phone-status-pad-x"),
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  fab: {
    width: px("--fab-size"),
    height: px("--fab-size"),
    borderRadius: px("--radius-fab"),
    backgroundColor: css["--fab-bg"],
    borderWidth: 1,
    borderColor: css["--fab-border"],
    boxShadow: css["--fab-shadow"],
    alignItems: "center",
    justifyContent: "center",
  },
  sectionRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: px("--space-4") },
  card: {
    backgroundColor: css["--card-bg"],
    borderRadius: px("--card-radius"),
    borderWidth: 1,
    borderColor: css["--card-border"],
  },
  period: {
    height: px("--period-height"),
    paddingHorizontal: px("--period-padding-x"),
    borderRadius: px("--period-height") / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  periodActive: { backgroundColor: glassPill, borderWidth: 1, borderColor: "rgba(24,24,27,0.10)" },
  glassTrack: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: px("--period-gap"),
    padding: glassInset,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: glassBorder,
    backgroundColor: Platform.OS === "web" ? glassFill : glassFillSolid,
    boxShadow: glassShadow,
    overflow: "hidden",
  },
  chip: {
    backgroundColor: css["--chip-bg"],
    borderRadius: px("--chip-radius"),
    paddingHorizontal: px("--chip-padding-x"),
    paddingVertical: px("--chip-padding-y"),
  },
  field: {
    height: px("--field-height"),
    borderWidth: 1,
    borderColor: css["--field-border"],
    borderRadius: px("--field-radius"),
    paddingHorizontal: px("--field-padding-x"),
    fontSize: px("--field-font-size"),
    lineHeight: px("--field-line-height"),
    letterSpacing: px("--field-font-size") * -0.02,
    color: css["--field-text"],
    fontFamily: fontFamily(400),
    fontWeight: "normal",
    backgroundColor: css["--field-bg"],
  },
  button: {
    height: px("--btn-height-lg"),
    borderRadius: px("--btn-radius"),
    backgroundColor: css["--btn-primary-bg"],
    alignItems: "center",
    justifyContent: "center",
  },
  errorBox: {
    backgroundColor: css["--feedback-error-muted"],
    borderRadius: px("--radius-lg"),
    padding: px("--space-3"),
    marginBottom: px("--space-3"),
  },
  empty: { paddingVertical: px("--empty-padding-y"), gap: px("--empty-gap") },
  skeleton: { backgroundColor: css["--skeleton-bg"], borderRadius: px("--skeleton-radius"), marginBottom: px("--space-3") },
  morphSlot: { width: "100%", alignItems: "center", position: "relative" },
  morphShadow: { boxShadow: glassShadow },
  morphFace: {
    overflow: "hidden",
    backgroundColor: Platform.OS === "web" ? glassFill : glassFillSolid,
    borderWidth: islandBorder,
    borderColor: glassBorder,
    boxShadow: glassHighlight,
  },
  morphLayer: { position: "absolute", top: "50%", left: "50%" },
  orderNote: { position: "absolute", bottom: "100%", left: 0, right: 0, alignItems: "center", marginBottom: px("--space-2") },
  orderMeasure: { position: "absolute", opacity: 0, left: 0, top: 0 },
  island: {
    width: "100%",
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    padding: glassInset,
  },
  pill: {
    position: "absolute",
    left: 0,
    top: 0,
    borderRadius: 999,
    backgroundColor: glassPill,
    borderWidth: 1,
    borderColor: "rgba(24,24,27,0.10)",
  },
  tabRow: { width: "100%", flexDirection: "row", alignItems: "center" },
  piece: {
    position: "absolute",
    left: 0,
    top: 0,
    borderRadius: 999,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  pieceFill: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(24,24,27,0.10)",
  },
  pieceIcon: { alignItems: "center", justifyContent: "center", gap: px("--space-1") },
  pieceField: { position: "absolute", left: 12, right: 12, top: 0, bottom: 0, justifyContent: "center" },
  pieceInput: {
    width: "100%",
    color: css["--island-text"],
    fontFamily: fontFamily(400),
    fontWeight: "normal",
    fontSize: px("--font-size-body-md"),
    padding: 0,
  },
  pieceSend: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  pieceSendHit: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  tab: { flex: 1, zIndex: 1, alignItems: "center", gap: px("--space-1"), paddingVertical: px("--space-1"), borderRadius: 999 },
  orderBare: {
    alignSelf: "center",
    height: px("--island-height") - islandBorder * 2,
    paddingLeft: px("--island-padding-inline"),
    paddingRight: px("--island-padding"),
    flexDirection: "row",
    alignItems: "center",
    gap: px("--space-3"),
  },
  orderIsland: {
    alignSelf: "center",
    height: px("--island-height"),
    paddingLeft: px("--island-padding-inline"),
    paddingRight: px("--island-padding"),
    borderRadius: px("--radius-island"),
    backgroundColor: css["--island-bg"],
    borderWidth: 1,
    borderColor: css["--island-border"],
    boxShadow: css["--island-shadow"],
    flexDirection: "row",
    alignItems: "center",
    gap: px("--space-3"),
  },
  orderCta: {
    width: px("--island-height") - px("--island-padding") * 2,
    height: px("--island-height") - px("--island-padding") * 2,
    borderRadius: px("--radius-full"),
    backgroundColor: css["--island-cta-bg"],
    alignItems: "center",
    justifyContent: "center",
  },
  seg: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    height: 40,
    padding: glassInset - 1,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: glassBorder,
    backgroundColor: Platform.OS === "web" ? glassFill : glassFillSolid,
    boxShadow: glassShadow,
    overflow: "hidden",
  },
  segItem: { flex: 1, height: 30, alignItems: "center", justifyContent: "center", borderRadius: 15 },
  segActive: { backgroundColor: glassPill, borderWidth: 1, borderColor: "rgba(24,24,27,0.10)" },
});
