import { Pressable, StyleSheet, Text, View } from "react-native";

export const theme = {
  bg: "#EEF3F9",
  surface: "#FFFFFF",
  surfaceMuted: "#F4F8FC",
  input: "#F7FAFD",
  border: "#DCE6F1",
  text: "#0B1B2E",
  muted: "#5D7288",
  accent: "#0B63E5",
  accentText: "#FFFFFF",
  danger: "#C81E3A",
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
    backgroundColor: "#E7F7E9",
    borderColor: "#BDE7C6",
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 13,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  toastError: { backgroundColor: "#FDECEC", borderColor: "#7F1D2D" },
  toastText: { color: "#147A32", fontWeight: "800", lineHeight: 20 },
  toastTextError: { color: "#C81E3A" },
  quick: {
    flex: 1,
    minHeight: 48,
    borderRadius: 20,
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
