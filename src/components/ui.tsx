import { Pressable, StyleSheet, Text, View } from "react-native";

export const theme = {
  bg: "#080D16",
  surface: "#101927",
  surfaceMuted: "#162236",
  input: "#0C1422",
  border: "#24344A",
  text: "#F4F7FB",
  muted: "#8FA3B8",
  accent: "#B7F34A",
  accentText: "#0B1206",
  danger: "#FDA4AF",
};

export function FeedbackToast({ message }: { message: string }) {
  if (!message) return null;
  const isError = /não|erro|informe|inválid|falh|precisa|selecione/i.test(message);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.toast, isError && styles.toastError]}
    >
      <Text style={[styles.toastText, isError && styles.toastTextError]}>{message}</Text>
    </View>
  );
}

export function QuickAction({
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
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quick,
        primary && styles.quickPrimary,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.quickText, primary && styles.quickTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 92,
    zIndex: 50,
    backgroundColor: "#173A2E",
    borderColor: "#2F6B4F",
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  toastError: { backgroundColor: "#2A1218", borderColor: "#7F1D2D" },
  toastText: { color: "#D9F99D", fontWeight: "800", lineHeight: 20 },
  toastTextError: { color: "#FDA4AF" },
  quick: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  quickPrimary: { backgroundColor: theme.accent, borderColor: theme.accent },
  quickText: { color: theme.text, fontWeight: "900", textAlign: "center" },
  quickTextPrimary: { color: theme.accentText },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
});
