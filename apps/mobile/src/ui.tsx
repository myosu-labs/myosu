import { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { direction, percentLabel } from "./format";

export const colors = {
  bg: "#FFFFFF",
  text: "#18181B",
  muted: "#5C5C66",
  teal: "#0E7C72",
  tealSoft: "#E7F6F4",
  up: "#E11D1D",
  down: "#1A5CDB",
  flat: "#6B6B75",
  island: "#E8E8EA",
  surface: "#F4F4F5",
  line: "#E8E8EA",
};

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {children}
    </ScrollView>
  );
}

export function Title({ children }: { children: string }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Field({
  label,
  value,
  onChangeText,
  secure,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  secure?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secure}
        autoCapitalize="none"
        style={styles.input}
      />
    </View>
  );
}

export function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.button, disabled ? styles.disabled : null]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={styles.error}>{message}</Text>;
}

export function Price({ value, change }: { value: string | null; change: string | null }) {
  const tone = direction(change);
  const color = tone === "up" ? colors.up : tone === "down" ? colors.down : colors.flat;
  const arrow = tone === "up" ? "▲ " : tone === "down" ? "▼ " : "";
  return (
    <Text style={[styles.price, { color }]}>
      {value ?? "—"} {arrow}
      {percentLabel(change)}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 120, gap: 16 },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  field: { gap: 6 },
  label: { color: colors.muted, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  button: { backgroundColor: colors.teal, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  disabled: { opacity: 0.5 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  error: { color: "#BE123C", fontSize: 14 },
  price: { fontSize: 14, fontVariant: ["tabular-nums"] },
});
