import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

const C = { bg: "#080D16", panel: "#101927", line: "#23344A", text: "#F4F7FB", muted: "#8FA1B7", accent: "#B8F36B", blue: "#76B7FF" };

function ProfileRow({ title, description, onPress, label = "ABRIR" }: { title: string; description: string; onPress?: () => void; label?: string }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed, !onPress && styles.disabled]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <Text style={styles.rowAction}>{label}</Text>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Voltar</Text></Pressable>
        <Text style={styles.eyebrow}>CONTA E PREFERÊNCIAS</Text>
        <Text style={styles.title}>Perfil</Text>
        <Text style={styles.subtitle}>Gerencie sua experiência no Investigacar.</Text>

        <View style={styles.identity}>
          <View style={styles.avatar}><Text style={styles.avatarText}>?</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.guest}>Visitante</Text>
            <Text style={styles.guestDescription}>Você está usando o Investigacar sem entrar em uma conta.</Text>
          </View>
          <View style={styles.status}><Text style={styles.statusText}>CONVIDADO</Text></View>
        </View>

        <Text style={styles.section}>SEU INVESTIGACAR</Text>
        <ProfileRow title="Minha garagem" description="Acesse e organize seus veículos." onPress={() => router.push("/garage")} />
        <ProfileRow title="Investigar veículo" description="Inicie uma nova investigação." onPress={() => router.push("/investigate")} />
        <ProfileRow title="Comparar veículos" description="Compare dados e custos lado a lado." onPress={() => router.push("/compare")} />
        <ProfileRow title="Avaliação de preço" description="Analise valores e custos informados." onPress={() => router.push("/evaluate")} />

        <Text style={styles.section}>CONTA E PRIVACIDADE</Text>
        <ProfileRow title="Dados pessoais" description="Cadastro de nome, e-mail e telefone ainda não disponível." label="EM BREVE" />
        <ProfileRow title="Segurança e acesso" description="Login e autenticação ainda não estão conectados." label="EM BREVE" />
        <ProfileRow title="Privacidade e dados" description="Consulte informações sobre o tratamento de dados quando a política estiver publicada." label="EM PREPARAÇÃO" />

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>PERFIL DE VISITANTE</Text>
          <Text style={styles.noticeText}>Nenhuma conta foi criada ou autenticada nesta versão. Não exibimos nome, e-mail ou dados pessoais fictícios. Os recursos de cadastro, login e sincronização serão habilitados após a implementação segura da autenticação e da política de privacidade.</Text>
        </View>
        <Text style={styles.footer}>INVESTIGACAR · PERFIL V0.1</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 48 },
  back: { alignSelf: "flex-start", paddingVertical: 10, paddingHorizontal: 4 },
  backText: { color: C.accent, fontSize: 14, fontWeight: "700" },
  eyebrow: { color: C.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginTop: 12 },
  title: { color: C.text, fontSize: 30, lineHeight: 36, fontWeight: "800", marginTop: 8 },
  subtitle: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 9, marginBottom: 20 },
  identity: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 17, padding: 16, marginBottom: 25 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#1C2C18", borderWidth: 1, borderColor: "#405A43", alignItems: "center", justifyContent: "center" },
  avatarText: { color: C.accent, fontSize: 24, fontWeight: "800" },
  guest: { color: C.text, fontSize: 15, fontWeight: "800" },
  guestDescription: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 4 },
  status: { backgroundColor: "#1C2C18", borderRadius: 20, paddingHorizontal: 9, paddingVertical: 6 },
  statusText: { color: C.accent, fontSize: 8, fontWeight: "900", letterSpacing: 0.5 },
  section: { color: C.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.3, marginBottom: 9, marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 13, padding: 14, marginBottom: 8 },
  rowTitle: { color: C.text, fontSize: 12, fontWeight: "800" },
  rowDescription: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 4 },
  rowAction: { color: C.blue, fontSize: 8, fontWeight: "900", letterSpacing: 0.5 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.78 },
  notice: { backgroundColor: "#282316", borderWidth: 1, borderColor: "#62502B", borderRadius: 13, padding: 14, marginTop: 15 },
  noticeTitle: { color: "#F6C66A", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  noticeText: { color: "#D6C9A7", fontSize: 10, lineHeight: 16, marginTop: 7 },
  footer: { color: "#66788D", fontSize: 9, fontWeight: "700", letterSpacing: 1, textAlign: "center", marginTop: 22 }
});
