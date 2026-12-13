import { router, Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TABS = [
  { route: "/", label: "Início", icon: "⌂" },
  { route: "/stock", label: "Estoque", icon: "▦" },
  { route: "/leads", label: "Leads", icon: "◎" },
  { route: "/settings", label: "Ajustes", icon: "⚙" },
] as const;

function BottomNav() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {TABS.map((tab) => {
        const active = pathname === tab.route;
        return (
          <Pressable
            key={tab.route}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            onPress={() => { if (!active) router.replace(tab.route); }}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <Text style={[styles.icon, active && styles.active]}>{tab.icon}</Text>
            <Text style={[styles.label, active && styles.active]}>{tab.label}</Text>
            <View style={active ? styles.dot : styles.dotSpacer} />
          </Pressable>
        );
      })}
    </View>
  );
}

export default function RootLayout() {
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#EEF3F9" }, animation: "fade" }} />
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#EEF3F9" },
  nav: { position: "absolute", left: 16, right: 16, bottom: 12, flexDirection: "row", backgroundColor: "rgba(255,255,255,0.96)", borderColor: "#DCE6F1", borderWidth: 1, borderRadius: 999, paddingTop: 8, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 18, elevation: 10 },
  tab: { flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 1 },
  icon: { color: "#5D7288", fontSize: 20, fontWeight: "900", lineHeight: 23 },
  label: { color: "#5D7288", fontSize: 11, fontWeight: "800" },
  active: { color: "#0B63E5" },
  dot: { width: 18, height: 3, borderRadius: 2, backgroundColor: "#0B63E5", marginTop: 3 },
  dotSpacer: { height: 3, marginTop: 3 },
  pressed: { opacity: 0.65 },
});
