import { router } from "expo-router";
import { ReactNode, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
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
    <Pressable onPress={onPress} style={[styles.period, active ? styles.periodActive : null]}>
      <T size={px("--font-size-body-sm")} weight={active ? 600 : 500} color={active ? css["--period-text-active"] : css["--period-text"]}>
        {label}
      </T>
    </Pressable>
  );
}

export function ComposerIsland() {
  const control = px("--island-height") - px("--island-padding") * 2;
  return (
    <View style={styles.composer}>
      <View style={[styles.composerField, { height: control }]}>
        <T size={px("--font-size-body-md")} weight={400} color={css["--island-placeholder"]}>
          묘수에게 물어보기
        </T>
      </View>
      <View style={[styles.send, { width: control, height: control }]}>
        <Image source={require("../assets/icon/avatar-catface-24.png")} style={{ width: px("--chat-send-icon-size"), height: px("--chat-send-icon-size") }} />
      </View>
    </View>
  );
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

const pillSpring = { damping: 18, stiffness: 230, mass: 0.72 };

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

export function TabIsland({ current }: { current: TabId }) {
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

  const pillStyle = useAnimatedStyle(() => {
    const t = progress.value;
    const x = fromX.value + (toX.value - fromX.value) * t;
    const y = fromY.value + (toY.value - fromY.value) * t;
    const width = fromW.value + (toW.value - fromW.value) * t;
    const height = fromH.value + (toH.value - fromH.value) * t;
    const travel = Math.min(Math.max(t, 0), 1);
    const distance = Math.abs(toX.value - fromX.value);
    const stretch = Math.sin(travel * Math.PI) * Math.min(distance * 0.35, 48);
    return {
      opacity: width > 0 ? 1 : 0,
      width: Math.max(0, width + stretch),
      height,
      transform: [{ translateX: x - stretch / 2 }, { translateY: y }],
    };
  });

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
    <View accessibilityLabel="하단 탐색" accessibilityRole="tablist" style={styles.island}>
      <Animated.View pointerEvents="none" style={[styles.pill, pillStyle]} />
      {tabs.map((tab) => {
        const active = tab.id === current;
        const color = active ? css["--island-text"] : css["--island-text-muted"];
        return (
          <Pressable
            key={tab.id}
            accessibilityLabel={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            aria-selected={active}
            onLayout={(event) => {
              const { x, y, width, height } = event.nativeEvent.layout;
              const next = { x, y, width, height };
              const prev = frames.current[tab.id];
              if (prev && nearly(prev, next)) return;
              frames.current[tab.id] = next;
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
    </View>
  );
}

export function TabDock({ current }: { current: TabId }) {
  const reduced = usePrefersReducedMotion();
  const shown = current !== "chat";
  const opacity = useSharedValue(shown ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(opacity);
      opacity.value = shown ? 1 : 0;
      return;
    }
    opacity.value = withTiming(shown ? 1 : 0, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [opacity, reduced, shown]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, styles.dockHost, fade]}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? "auto" : "no-hide-descendants"}
    >
      <View pointerEvents="box-none" style={styles.dockPhone}>
        <View pointerEvents={shown ? "box-none" : "none"} style={styles.dock}>
          <TabIsland current={current} />
          <View style={styles.indicator} />
        </View>
      </View>
    </Animated.View>
  );
}

export function OrderIsland({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.orderIsland}>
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
    <View style={styles.seg}>
      {items.map((item) => {
        const active = item.id === value;
        return (
          <Pressable key={item.id} onPress={() => onChange(item.id)} style={[styles.segItem, active ? styles.segActive : null]}>
            <T size={px("--font-size-body-md")} weight={active ? 600 : 500} color={active ? css["--text-primary"] : css["--text-secondary"]}>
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
    backgroundColor: css["--bg-default"],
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
    borderRadius: px("--period-radius"),
    alignItems: "center",
    justifyContent: "center",
  },
  periodActive: { backgroundColor: css["--period-bg-active"] },
  composer: {
    width: "100%",
    minHeight: px("--island-height"),
    backgroundColor: css["--island-bg"],
    borderRadius: px("--radius-island"),
    boxShadow: css["--island-shadow"],
    borderWidth: 1,
    borderColor: css["--island-border"],
    flexDirection: "row",
    alignItems: "center",
    gap: px("--island-gap"),
    padding: px("--island-padding"),
  },
  composerField: {
    flex: 1,
    borderRadius: px("--radius-full"),
    backgroundColor: css["--island-input"],
    justifyContent: "center",
    paddingHorizontal: px("--space-4"),
  },
  send: {
    borderRadius: px("--radius-full"),
    backgroundColor: css["--island-send-bg-disabled"],
    borderWidth: 1,
    borderColor: css["--island-send-border"],
    alignItems: "center",
    justifyContent: "center",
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
  island: {
    alignSelf: "stretch",
    width: "100%",
    position: "relative",
    minHeight: px("--island-height"),
    backgroundColor: css["--island-bg"],
    borderRadius: px("--radius-island"),
    borderWidth: 1,
    borderColor: css["--island-border"],
    boxShadow: css["--island-shadow"],
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: px("--space-2"),
    paddingBottom: px("--space-2"),
    paddingTop: px("--space-1"),
  },
  pill: {
    position: "absolute",
    left: 0,
    top: 0,
    borderRadius: px("--radius-lg"),
    backgroundColor: css["--island-tab-active-bg"],
  },
  tab: { flex: 1, zIndex: 1, alignItems: "center", gap: px("--space-1"), paddingVertical: px("--space-1"), borderRadius: px("--radius-lg") },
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
    backgroundColor: css["--bg-muted"],
    borderRadius: px("--radius-lg"),
    padding: px("--space-1"),
    height: 40,
  },
  segItem: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: px("--radius-md") },
  segActive: { backgroundColor: css["--surface-default"] },
});
