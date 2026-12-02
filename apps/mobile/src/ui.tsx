import { router } from "expo-router";
import { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { direction } from "./format";
import { IconArrow, IconBack, IconBell, IconChat, IconExplore, IconHome, IconSearch, IconStar } from "./icons";
import { css, fontFamily, px } from "./theme";

type Weight = 400 | 500 | 600 | 700;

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
          fontSize: size,
          color,
          letterSpacing: size >= 20 ? -0.6 : -0.28,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Phone({ children, dock }: { children: ReactNode; dock?: ReactNode }) {
  return (
    <View style={styles.stage}>
      <View style={styles.phone}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {dock ? <View style={styles.dock}>{dock}</View> : null}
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

export function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.button, disabled ? { backgroundColor: css["--btn-primary-bg-disabled"] } : null]}>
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

export function TabIsland({ current }: { current: "home" | "explore" | "chat" | "hypothesis" }) {
  const tabs = [
    { id: "home" as const, label: "홈", href: "/home", icon: IconHome },
    { id: "explore" as const, label: "탐색", href: "/explore", icon: IconExplore },
    { id: "chat" as const, label: "묘수", href: "/chat", icon: IconChat },
    { id: "hypothesis" as const, label: "내 가설", href: "/hypothesis", icon: IconStar },
  ];
  return (
    <View style={styles.island}>
      {tabs.map((tab) => {
        const active = tab.id === current;
        const color = active ? css["--island-text"] : css["--island-text-muted"];
        return (
          <Pressable key={tab.id} onPress={() => router.push(tab.href)} style={[styles.tab, active ? styles.tabActive : null]}>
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
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: px("--island-inset"),
    paddingBottom: px("--island-bottom"),
    paddingTop: px("--space-1"),
    backgroundColor: css["--bg-default"],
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
  fab: {
    width: px("--fab-size"),
    height: px("--fab-size"),
    borderRadius: px("--radius-fab"),
    backgroundColor: css["--fab-bg"],
    borderWidth: 1,
    borderColor: css["--fab-border"],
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
    color: css["--field-text"],
    fontFamily: fontFamily(400),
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
    minHeight: px("--island-height"),
    backgroundColor: css["--island-bg"],
    borderRadius: px("--radius-island"),
    borderWidth: 1,
    borderColor: css["--island-border"],
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: px("--space-2"),
    paddingBottom: px("--space-2"),
    paddingTop: px("--space-1"),
  },
  tab: { flex: 1, alignItems: "center", gap: px("--space-1"), paddingVertical: px("--space-1"), borderRadius: px("--radius-lg") },
  tabActive: { backgroundColor: css["--island-tab-active-bg"] },
  orderIsland: {
    alignSelf: "center",
    height: px("--island-height"),
    paddingLeft: px("--island-padding-inline"),
    paddingRight: px("--island-padding"),
    borderRadius: px("--radius-island"),
    backgroundColor: css["--island-bg"],
    borderWidth: 1,
    borderColor: css["--island-border"],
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
