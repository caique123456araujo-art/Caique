import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { compareVehicles, type ComparisonMetric } from "../src/domain/valuation/vehicle-comparison";
import { parseBrazilianNumber } from "../src/domain/numbers/parse-brazilian-number";

const C = {
  bg: "#080D16", panel: "#101927", panel2: "#142235", line: "#23344A",
  text: "#F4F7FB", muted: "#8FA1B7", accent: "#B8F36B", warning: "#F6C66A",
};

function money(value: number | null): string {
  return value === null ? "Não informado" : value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function MetricCard({ title, metric, format = "money" }: {
  title: string; metric: ComparisonMetric; format?: "money" | "percent";
}) {
  const render = (value: number | null) => value === null ? "—" : format === "money"
    ? money(value)
    : `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  const winner = metric.direction === "first" ? "Veículo A"
    : metric.direction === "second" ? "Veículo B"
    : metric.direction === "tie" ? "Empate" : "Dados insuficientes";
  return (
    <View style={styles.metric}>
      <Text style={styles.metricTitle}>{title}</Text>
      <View style={styles.metricValues}>
        <View style={styles.metricColumn}><Text style={styles.metricLabel}>VEÍCULO A</Text><Text style={styles.metricValue}>{render(metric.firstValue)}</Text></View>
        <View style={styles.metricColumn}><Text style={styles.metricLabel}>VEÍCULO B</Text><Text style={styles.metricValue}>{render(metric.secondValue)}</Text></View>
      </View>
      <Text style={styles.metricWinner}>{winner}</Text>
      <Text style={styles.metricExplanation}>{metric.explanation}</Text>
    </View>
  );
}

export default function CompareScreen() {
  const router = useRouter();
  const [aMake, setAMake] = useState("");
  const [aModel, setAModel] = useState("");
  const [aYear, setAYear] = useState("");
  const [aPrice, setAPrice] = useState("");
  const [aReference, setAReference] = useState("");
  const [bMake, setBMake] = useState("");
  const [bModel, setBModel] = useState("");
  const [bYear, setBYear] = useState("");
  const [bPrice, setBPrice] = useState("");
  const [bReference, setBReference] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ReturnType<typeof compareVehicles> | null>(null);

  const ready = useMemo(() => [aMake,aModel,aYear,bMake,bModel,bYear].every((v) => v.trim()), [aMake,aModel,aYear,bMake,bModel,bYear]);

  function calculate() {
    setError("");
    setResult(null);
    try {
      const candidate = (id: string, make: string, model: string, year: string, price: string, reference: string) => {
        if (price.trim() && !reference.trim()) throw new Error(`Informe a referência de preço do veículo ${id}, ou deixe os dois valores vazios.`);
        if (!price.trim() && reference.trim()) throw new Error(`Informe o preço anunciado do veículo ${id}, ou deixe os dois valores vazios.`);
        return {
          id,
          vehicle: { make: make.trim(), model: model.trim(), modelYear: parseBrazilianNumber(year) },
          ...(price.trim() ? { askingPrice: parseBrazilianNumber(price), referencePrice: parseBrazilianNumber(reference) } : {}),
        };
      };
      setResult(compareVehicles(
        candidate("A", aMake, aModel, aYear, aPrice, aReference),
        candidate("B", bMake, bModel, bYear, bPrice, bReference),
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível comparar os veículos.");
    }
  }

  function field(label: string, value: string, onChangeText: (v: string) => void, placeholder: string, numeric = false) {
    return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={(v) => { onChangeText(v); setResult(null); }} placeholder={placeholder} placeholderTextColor="#71839A" keyboardType={numeric ? "decimal-pad" : "default"} style={styles.input}/></View>;
  }

  function vehicleForm(title: string, make: string, setMake: (v:string)=>void, model: string, setModel: (v:string)=>void, year: string, setYear:(v:string)=>void, price:string, setPrice:(v:string)=>void, reference:string, setReference:(v:string)=>void) {
    return <View style={styles.vehicleCard}>
      <Text style={styles.vehicleHeading}>{title}</Text>
      {field("Marca",make,setMake,"Ex.: Honda")}
      {field("Modelo e versão",model,setModel,"Ex.: Civic EXL")}
      {field("Ano-modelo",year,setYear,"Ex.: 2020",true)}
      {field("Preço anunciado (R$)",price,setPrice,"Opcional",true)}
      {field("Referência de preço (R$)",reference,setReference,"Obrigatória se informar preço",true)}
    </View>;
  }

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
    <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Voltar</Text></Pressable>
    <Text style={styles.eyebrow}>COMPARAÇÃO INTELIGENTE</Text>
    <Text style={styles.title}>Dois veículos. Uma decisão mais clara.</Text>
    <Text style={styles.subtitle}>Compare preço anunciado e proximidade da referência. Os valores são informados por você; nenhuma consulta externa é realizada aqui.</Text>
    {vehicleForm("VEÍCULO A",aMake,setAMake,aModel,setAModel,aYear,setAYear,aPrice,setAPrice,aReference,setAReference)}
    {vehicleForm("VEÍCULO B",bMake,setBMake,bModel,setBModel,bYear,setBYear,bPrice,setBPrice,bReference,setBReference)}
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <Pressable onPress={calculate} disabled={!ready} style={({pressed})=>[styles.button,(!ready||pressed)&&styles.buttonMuted]}><Text style={styles.buttonText}>COMPARAR VEÍCULOS</Text></Pressable>
    {result ? <View style={styles.resultCard}>
      <Text style={styles.resultEyebrow}>RESULTADO COMPARATIVO</Text>
      <Text style={styles.resultTitle}>{result.first.vehicle.make} {result.first.vehicle.model} × {result.second.vehicle.make} {result.second.vehicle.model}</Text>
      <MetricCard title="Preço anunciado" metric={result.askingPrice}/>
      <MetricCard title="Distância percentual até a referência" metric={result.referenceGap} format="percent"/>
      <MetricCard title="Custo econômico mensal" metric={result.monthlyEconomicCost}/>
      <View style={styles.limitBox}><Text style={styles.limitTitle}>SEM VENCEDOR ARTIFICIAL</Text><Text style={styles.limitText}>Ainda não há dados suficientes para apontar a melhor compra. A comparação não avalia estado mecânico, quilometragem, versão exata, histórico, documentação ou liquidez.</Text></View>
      {result.limitations.map((item,index)=><Text key={index} style={styles.limitation}>• {item}</Text>)}
    </View> : null}
    <Text style={styles.footer}>INVESTIGACAR · COMPARAÇÃO EM DESENVOLVIMENTO</Text>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:C.bg}, container:{width:"100%",maxWidth:760,alignSelf:"center",paddingHorizontal:20,paddingTop:12,paddingBottom:48},
  back:{alignSelf:"flex-start",paddingVertical:10,paddingHorizontal:4},backText:{color:C.accent,fontSize:14,fontWeight:"700"},
  eyebrow:{color:C.accent,fontSize:10,fontWeight:"900",letterSpacing:1.6,marginTop:8},title:{color:C.text,fontSize:29,lineHeight:36,fontWeight:"800",marginTop:8},subtitle:{color:C.muted,fontSize:12,lineHeight:19,marginTop:9,marginBottom:20},
  vehicleCard:{backgroundColor:C.panel,borderColor:C.line,borderWidth:1,borderRadius:17,padding:16,marginBottom:13},vehicleHeading:{color:C.accent,fontSize:10,fontWeight:"900",letterSpacing:1.3,marginBottom:4},
  field:{marginTop:12},label:{color:"#C7D2DF",fontSize:11,fontWeight:"700",marginBottom:7},input:{backgroundColor:"#0A1320",borderWidth:1,borderColor:C.line,borderRadius:11,paddingHorizontal:13,paddingVertical:12,color:C.text,fontSize:14},
  button:{backgroundColor:C.accent,borderRadius:13,paddingVertical:16,alignItems:"center",marginTop:4,marginBottom:18},buttonMuted:{opacity:0.45},buttonText:{color:C.bg,fontSize:12,fontWeight:"900",letterSpacing:1},error:{color:"#FF9C9C",fontSize:12,lineHeight:18,marginBottom:12},
  resultCard:{backgroundColor:C.panel2,borderWidth:1,borderColor:"#405A43",borderRadius:18,padding:15,marginBottom:20},resultEyebrow:{color:C.accent,fontSize:9,fontWeight:"900",letterSpacing:1.3},resultTitle:{color:C.text,fontSize:17,fontWeight:"800",marginTop:7,marginBottom:12},
  metric:{backgroundColor:"#0D1927",borderWidth:1,borderColor:C.line,borderRadius:13,padding:13,marginTop:10},metricTitle:{color:C.text,fontSize:12,fontWeight:"800"},metricValues:{flexDirection:"row",gap:12,marginTop:12},metricColumn:{flex:1,minWidth:0},metricLabel:{color:C.muted,fontSize:8,fontWeight:"900",letterSpacing:1},metricValue:{color:C.text,fontSize:14,fontWeight:"800",marginTop:5},metricWinner:{color:C.accent,fontSize:11,fontWeight:"900",marginTop:12},metricExplanation:{color:C.muted,fontSize:10,lineHeight:15,marginTop:4},
  limitBox:{backgroundColor:"#282316",borderWidth:1,borderColor:"#62502B",borderRadius:12,padding:13,marginTop:13},limitTitle:{color:C.warning,fontSize:9,fontWeight:"900",letterSpacing:1},limitText:{color:"#D6C9A7",fontSize:10,lineHeight:16,marginTop:6},limitation:{color:C.muted,fontSize:10,lineHeight:16,marginTop:8},footer:{color:"#66788D",fontSize:9,fontWeight:"700",letterSpacing:1,textAlign:"center",marginTop:18},
});
