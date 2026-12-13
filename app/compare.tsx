import { useCallback, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { FeedbackToast } from "../src/components/ui";
import { buildOwnershipCostAutofill, parseVehicleListingText } from "../src/domain/autofill/vehicle-autofill";
import type { StockVehicle } from "../src/domain/inventory/vehicle-stock";
import { compareVehicles, type ComparisonMetric, type VehicleComparisonCandidate } from "../src/domain/valuation/vehicle-comparison";
import type { OwnershipCostInput } from "../src/domain/ownership/cost-calculator";
import { parseBrazilianNumber } from "../src/domain/numbers/parse-brazilian-number";

const C = { bg:"#080D16", panel:"#101927", panel2:"#142235", line:"#23344A", text:"#F4F7FB", muted:"#8FA1B7", accent:"#B8F36B", warning:"#F6C66A" };
type VehicleFormData = {
  make:string; model:string; year:string; price:string; reference:string;
  annualKm:string; consumption:string; fuelPrice:string; insurance:string; ipva:string; maintenance:string;
  financing:string; parking:string; tolls:string; licensing:string; depreciation:string;
};
const emptyVehicle = (): VehicleFormData => ({
  make:"",model:"",year:"",price:"",reference:"",annualKm:"",consumption:"",fuelPrice:"",
  insurance:"",ipva:"",maintenance:"",financing:"",parking:"",tolls:"",licensing:"",depreciation:"",
});

function money(value:number|null):string {
  return value===null ? "Não informado" : value.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
}
function MetricCard({title,metric,format="money"}:{title:string;metric:ComparisonMetric;format?:"money"|"percent"}) {
  const render=(value:number|null)=>value===null?"—":format==="money"?money(value):`${value.toLocaleString("pt-BR",{maximumFractionDigits:2})}%`;
  const winner=metric.direction==="first"?"Veículo A":metric.direction==="second"?"Veículo B":metric.direction==="tie"?"Empate":"Dados insuficientes";
  return <View style={styles.metric}>
    <Text style={styles.metricTitle}>{title}</Text>
    <View style={styles.metricValues}>
      <View style={styles.metricColumn}><Text style={styles.metricLabel}>VEÍCULO A</Text><Text style={styles.metricValue}>{render(metric.firstValue)}</Text></View>
      <View style={styles.metricColumn}><Text style={styles.metricLabel}>VEÍCULO B</Text><Text style={styles.metricValue}>{render(metric.secondValue)}</Text></View>
    </View>
    <Text style={styles.metricWinner}>{winner}</Text><Text style={styles.metricExplanation}>{metric.explanation}</Text>
  </View>;
}
function Field({label,value,onChange,placeholder,numeric=false,hint}:{label:string;value:string;onChange:(v:string)=>void;placeholder:string;numeric?:boolean;hint?:string}) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#71839A" keyboardType={numeric?"decimal-pad":"default"} style={styles.input}/>{hint?<Text style={styles.hint}>{hint}</Text>:null}</View>;
}
function VehicleCard({title,data,onChange,stock,onImport,onAutofill,onPaste}:{title:string;data:VehicleFormData;onChange:(key:keyof VehicleFormData,value:string)=>void;stock:StockVehicle[];onImport:(v:StockVehicle)=>void;onAutofill:()=>void;onPaste:()=>void}) {
  const f=(key:keyof VehicleFormData,label:string,placeholder:string,numeric=false,hint?:string)=><Field label={label} value={data[key]} onChange={v=>onChange(key,v)} placeholder={placeholder} numeric={numeric} hint={hint}/>;
  return <View style={styles.vehicleCard}>
    <Text style={styles.vehicleHeading}>{title}</Text>
    <View style={styles.chipRow}>
      <Pressable accessibilityRole="button" style={styles.chip} onPress={onPaste}><Text style={styles.chipText}>Colar anúncio</Text></Pressable>
      <Pressable accessibilityRole="button" style={styles.chip} onPress={onAutofill}><Text style={styles.chipText}>Preencher custos</Text></Pressable>
    </View>
    {stock.length ? <View style={styles.chipRow}>{stock.slice(0,10).map(v=><Pressable accessibilityRole="button" key={v.id} style={styles.chip} onPress={()=>onImport(v)}><Text style={styles.chipText}>{v.make} {v.model} {v.modelYear}</Text></Pressable>)}</View> : null}
    {f("make","Marca","Ex.: Honda")}{f("model","Modelo e versão","Ex.: Civic EXL")}{f("year","Ano-modelo","Ex.: 2020",true)}
    <View style={styles.subsection}><Text style={styles.subheading}>PREÇO DE COMPRA</Text><Text style={styles.hint}>Opcional. Se informar um dos valores, informe os dois. A referência é manual, não é consulta FIPE.</Text>
      {f("price","Preço anunciado (R$)","Ex.: 98.000",true)}{f("reference","Referência de preço (R$)","Ex.: 100.000",true)}
    </View>
    <View style={styles.subsection}><Text style={styles.subheading}>CUSTO DE PROPRIEDADE</Text><Text style={styles.hint}>Opcional. Para calcular, preencha os seis campos principais. Os campos adicionais podem ficar vazios.</Text>
      {f("annualKm","Quilometragem anual (km)","Ex.: 12.000",true,"Informe o total anual em quilômetros. Ex.: 12.000 significa doze mil km por ano; não digite apenas 12.")}
      {f("consumption","Consumo médio (km/l)","Ex.: 10,5",true)}
      {f("fuelPrice","Combustível por litro (R$)","Ex.: 6,20",true)}
      {f("insurance","Seguro mensal (R$)","Ex.: 250",true)}
      {f("ipva","IPVA anual (R$)","Ex.: 2.400",true)}
      {f("maintenance","Manutenção anual estimada (R$)","Ex.: 3.000",true)}
      {f("financing","Financiamento mensal (R$)","Opcional",true)}
      {f("parking","Estacionamento mensal (R$)","Opcional",true)}
      {f("tolls","Pedágios mensais (R$)","Opcional",true)}
      {f("licensing","Licenciamento anual (R$)","Opcional",true)}
      {f("depreciation","Depreciação anual estimada (R$)","Opcional",true,"Estimativa informada por você, não uma previsão garantida de revenda.")}
    </View>
  </View>;
}
function buildCosts(data:VehicleFormData,label:string):OwnershipCostInput|undefined {
  const keys=["annualKm","consumption","fuelPrice","insurance","ipva","maintenance"] as const;
  const optionalKeys=["financing","parking","tolls","licensing","depreciation"] as const;
  const hasAny=[...keys,...optionalKeys].some(key=>data[key].trim());
  if(!hasAny)return undefined;
  const labels:Record<typeof keys[number],string>={
    annualKm:"quilometragem anual",consumption:"consumo médio",fuelPrice:"preço do combustível",
    insurance:"seguro mensal",ipva:"IPVA anual",maintenance:"manutenção anual",
  };
  const missing=keys.filter(key=>!data[key].trim());
  if(missing.length)throw new Error(`Veículo ${label}: para calcular o custo, preencha: ${missing.map(key=>labels[key]).join(", ")}.`);
  const parsed=(key:string)=>parseBrazilianNumber(data[key as keyof VehicleFormData]);
  return {
    annualDistanceKm:parsed("annualKm"),fuelConsumptionKmPerLiter:parsed("consumption"),
    fuelPricePerLiter:parsed("fuelPrice"),monthlyInsurance:parsed("insurance"),
    annualIpva:parsed("ipva"),annualMaintenance:parsed("maintenance"),
    ...(data.financing.trim()?{monthlyFinancing:parsed("financing")}:{ }),
    ...(data.parking.trim()?{monthlyParking:parsed("parking")}:{ }),
    ...(data.tolls.trim()?{monthlyTolls:parsed("tolls")}:{ }),
    ...(data.licensing.trim()?{annualLicensing:parsed("licensing")}:{ }),
    ...(data.depreciation.trim()?{annualDepreciation:parsed("depreciation")}:{ }),
  };
}
function buildCandidate(id:string,data:VehicleFormData):VehicleComparisonCandidate {
  if(Boolean(data.price.trim())!==Boolean(data.reference.trim()))throw new Error(`Veículo ${id}: informe preço anunciado e referência juntos, ou deixe ambos vazios.`);
  const ownershipCosts=buildCosts(data,id);
  return {
    id,vehicle:{make:data.make.trim(),model:data.model.trim(),modelYear:parseBrazilianNumber(data.year)},
    ...(data.price.trim()?{askingPrice:parseBrazilianNumber(data.price),referencePrice:parseBrazilianNumber(data.reference)}:{}),
    ...(ownershipCosts?{ownershipCosts}:{}),
  };
}

export default function CompareScreen() {
  const router=useRouter();
  const [a,setA]=useState<VehicleFormData>(emptyVehicle);
  const [b,setB]=useState<VehicleFormData>(emptyVehicle);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [stock,setStock]=useState<StockVehicle[]>([]);
  useFocusEffect(useCallback(()=>{ let active=true; AsyncStorage.getItem("investigacar.stock.v1").then(raw=>{ if(active&&raw) setStock((JSON.parse(raw) as {vehicles?:StockVehicle[]}).vehicles??[]); }).catch(()=>undefined); return ()=>{active=false;}; },[]));
  const fmt=(n:number)=>n.toLocaleString("pt-BR",{maximumFractionDigits:2});
  const importVehicle=(which:"a"|"b",v:StockVehicle)=>{
    const setter=which==="a"?setA:setB;
    setter(prev=>({...prev,make:v.make,model:v.model,year:String(v.modelYear),price:fmt(v.askingPrice),reference:v.fipePrice?fmt(v.fipePrice):prev.reference}));
    setNotice(`Veículo ${which.toUpperCase()} importado do estoque: ${v.make} ${v.model}.`); setResult(null); setError("");
  };
  const autofillCosts=(which:"a"|"b")=>{
    const data=which==="a"?a:b; const setter=which==="a"?setA:setB;
    try{
      const priceText=data.reference.trim()||data.price.trim();
      if(!priceText||!data.year.trim()) throw new Error(`Veículo ${which.toUpperCase()}: informe preço e ano (ou importe do estoque) antes de preencher custos.`);
      const category=parseVehicleListingText(`${data.make} ${data.model}`).category??"hatch_sedan";
      const fill=buildOwnershipCostAutofill({vehiclePrice:parseBrazilianNumber(priceText),category,modelYear:parseBrazilianNumber(data.year)});
      setter(prev=>({...prev,
        annualKm:prev.annualKm||fmt(fill.values.annualDistanceKm),
        consumption:prev.consumption||fmt(fill.values.fuelConsumptionKmPerLiter),
        fuelPrice:prev.fuelPrice||fmt(fill.values.fuelPricePerLiter),
        insurance:prev.insurance||fmt(fill.values.monthlyInsurance),
        ipva:prev.ipva||fmt(fill.values.annualIpva),
        maintenance:prev.maintenance||fmt(fill.values.annualMaintenance),
        licensing:prev.licensing||fmt(fill.values.annualLicensing),
        depreciation:prev.depreciation||fmt(fill.values.annualDepreciation),
      }));
      setNotice(`Custos do veículo ${which.toUpperCase()} estimados e editáveis. Nada digitado foi alterado.`); setError("");
    }catch(cause){ setError(cause instanceof Error?cause.message:"Não foi possível preencher os custos."); }
  };
  const pasteListing=async(which:"a"|"b")=>{
    try{
      const text=await Clipboard.getStringAsync();
      if(!text.trim()){ setNotice("A área de transferência está vazia. Copie o anúncio e tente de novo."); return; }
      const p=parseVehicleListingText(text); const setter=which==="a"?setA:setB;
      setter(prev=>({...prev,make:p.make??prev.make,model:p.model??prev.model,year:p.modelYear?String(p.modelYear):prev.year,price:p.askingPrice?fmt(p.askingPrice):prev.price,reference:p.fipePrice?fmt(p.fipePrice):prev.reference}));
      setNotice(p.make||p.model?`Anúncio colado no veículo ${which.toUpperCase()}. Confira e preencha os custos.`:"Colei o texto, mas não reconheci o veículo.");
    }catch{ setNotice("Não consegui acessar a área de transferência."); }
  };
  const [result,setResult]=useState<ReturnType<typeof compareVehicles>|null>(null);
  const ready=useMemo(()=>[a.make,a.model,a.year,b.make,b.model,b.year].every(v=>v.trim()),[a.make,a.model,a.year,b.make,b.model,b.year]);
  const update=(which:"a"|"b",key:keyof VehicleFormData,value:string)=>{
    (which==="a"?setA:setB)(previous=>({...previous,[key]:value}));
    setResult(null);setError("");
  };
  function calculate(){
    setError("");setResult(null);
    try{setResult(compareVehicles(buildCandidate("A",a),buildCandidate("B",b)));}
    catch(cause){setError(cause instanceof Error?cause.message:"Não foi possível comparar os veículos.");}
  }
  return <SafeAreaView style={styles.safe}><KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={{flex:1}}><ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
    <Pressable onPress={()=>router.back()} style={styles.back}><Text style={styles.backText}>‹  Voltar</Text></Pressable>
    <Text style={styles.eyebrow}>COMPARAÇÃO INTELIGENTE</Text><Text style={styles.title}>Dois veículos. Uma decisão mais clara.</Text>
    <Text style={styles.subtitle}>Importe do estoque ou cole o anúncio de cada veículo, preencha os custos com um toque e compare. Sem redigitar.</Text>
    <VehicleCard title="VEÍCULO A" data={a} onChange={(key,value)=>update("a",key,value)} stock={stock} onImport={v=>importVehicle("a",v)} onAutofill={()=>autofillCosts("a")} onPaste={()=>pasteListing("a")}/>
    <VehicleCard title="VEÍCULO B" data={b} onChange={(key,value)=>update("b",key,value)} stock={stock} onImport={v=>importVehicle("b",v)} onAutofill={()=>autofillCosts("b")} onPaste={()=>pasteListing("b")}/>
    {error?<Text style={styles.error}>{error}</Text>:null}
    {!ready?<Text style={styles.hint}>Para comparar, cada veículo precisa de marca, modelo e ano — importe do estoque ou cole o anúncio.</Text>:null}
    <Pressable accessibilityRole="button" onPress={calculate} disabled={!ready} style={({pressed})=>[styles.button,(!ready||pressed)&&styles.buttonMuted]}><Text style={styles.buttonText}>COMPARAR VEÍCULOS</Text></Pressable>
    {result?<View style={styles.resultCard}>
      <Text style={styles.resultEyebrow}>RESULTADO COMPARATIVO</Text>
      <Text style={styles.resultTitle}>{result.first.vehicle.make} {result.first.vehicle.model} × {result.second.vehicle.make} {result.second.vehicle.model}</Text>
      <MetricCard title="Preço anunciado" metric={result.askingPrice}/>
      <MetricCard title="Distância percentual até a referência" metric={result.referenceGap} format="percent"/>
      <MetricCard title="Custo econômico mensal estimado" metric={result.monthlyEconomicCost}/>
      {result.first.ownershipCosts&&result.second.ownershipCosts?<View style={styles.costSummary}>
        <Text style={styles.subheading}>DETALHAMENTO DOS CUSTOS MENSAIS</Text>
        {([
          ["Combustível",result.first.ownershipCosts.monthlyFuel,result.second.ownershipCosts.monthlyFuel],
          ["Seguro",result.first.ownershipCosts.monthlyInsurance,result.second.ownershipCosts.monthlyInsurance],
          ["IPVA",result.first.ownershipCosts.monthlyIpva,result.second.ownershipCosts.monthlyIpva],
          ["Manutenção",result.first.ownershipCosts.monthlyMaintenance,result.second.ownershipCosts.monthlyMaintenance],
          ["Financiamento",result.first.ownershipCosts.monthlyFinancing,result.second.ownershipCosts.monthlyFinancing],
          ["Estacionamento",result.first.ownershipCosts.monthlyParking,result.second.ownershipCosts.monthlyParking],
          ["Pedágios",result.first.ownershipCosts.monthlyTolls,result.second.ownershipCosts.monthlyTolls],
          ["Licenciamento",result.first.ownershipCosts.monthlyLicensing,result.second.ownershipCosts.monthlyLicensing],
          ["Depreciação estimada",result.first.ownershipCosts.monthlyDepreciation,result.second.ownershipCosts.monthlyDepreciation],
        ] as const).map(([label,first,second])=><View key={label} style={styles.costRow}><Text style={styles.costLabel}>{label}</Text><Text style={styles.costValue}>{money(first)}</Text><Text style={styles.costValue}>{money(second)}</Text></View>)}
        <View style={styles.cashSummary}><Text style={styles.costLabel}>Desembolso mensal (inclui financiamento)</Text><Text style={styles.costValue}>{money(result.first.ownershipCosts.totalMonthly)}</Text><Text style={styles.costValue}>{money(result.second.ownershipCosts.totalMonthly)}</Text></View>
        <Text style={styles.hint}>O custo econômico inclui depreciação e exclui parcela de financiamento. O desembolso inclui financiamento e exclui depreciação.</Text>
      </View>:<Text style={styles.hint}>O custo mensal não foi comparado: preencha os custos dos dois veículos para habilitar essa análise.</Text>}
      <View style={styles.limitBox}><Text style={styles.limitTitle}>SEM VENCEDOR ARTIFICIAL</Text><Text style={styles.limitText}>Ainda não há dados suficientes para apontar a melhor compra. A comparação não avalia estado mecânico, quilometragem real, versão exata, histórico, documentação ou liquidez.</Text></View>
      {result.limitations.map((item,index)=><Text key={index} style={styles.limitation}>• {item}</Text>)}
    </View>:null}
    <Text style={styles.footer}>INVESTIGACAR · COMPARAÇÃO EM DESENVOLVIMENTO</Text>
  </ScrollView></KeyboardAvoidingView><FeedbackToast message={error||notice}/></SafeAreaView>;
}

const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:C.bg},container:{width:"100%",maxWidth:760,alignSelf:"center",paddingHorizontal:20,paddingTop:12,paddingBottom:120},
 back:{alignSelf:"flex-start",paddingVertical:10,paddingHorizontal:4},backText:{color:C.accent,fontSize:14,fontWeight:"700"},
 eyebrow:{color:C.accent,fontSize:10,fontWeight:"900",letterSpacing:1.6,marginTop:8},title:{color:C.text,fontSize:29,lineHeight:36,fontWeight:"800",marginTop:8},subtitle:{color:C.muted,fontSize:12,lineHeight:19,marginTop:9,marginBottom:20},
 chipRow:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:10},chip:{borderWidth:1,borderColor:C.line,borderRadius:999,paddingHorizontal:12,paddingVertical:10,backgroundColor:C.panel2},chipText:{color:C.text,fontSize:11,fontWeight:"800"},
 vehicleCard:{backgroundColor:C.panel,borderColor:C.line,borderWidth:1,borderRadius:17,padding:16,marginBottom:13},vehicleHeading:{color:C.accent,fontSize:10,fontWeight:"900",letterSpacing:1.3,marginBottom:4},
 subsection:{borderTopWidth:1,borderTopColor:C.line,marginTop:18,paddingTop:14},subheading:{color:C.accent,fontSize:9,fontWeight:"900",letterSpacing:1.2,marginBottom:5},
 field:{marginTop:12},label:{color:"#334E68",fontSize:11,fontWeight:"700",marginBottom:7},input:{backgroundColor:"#0A1320",borderWidth:1,borderColor:C.line,borderRadius:11,paddingHorizontal:13,paddingVertical:12,color:C.text,fontSize:14},hint:{color:C.muted,fontSize:10,lineHeight:15,marginTop:6},
 button:{backgroundColor:C.accent,borderRadius:13,paddingVertical:16,alignItems:"center",marginTop:4,marginBottom:18},buttonMuted:{opacity:0.45},buttonText:{color:C.bg,fontSize:12,fontWeight:"900",letterSpacing:1},error:{color:"#FF9C9C",fontSize:12,lineHeight:18,marginBottom:12},
 resultCard:{backgroundColor:C.panel2,borderWidth:1,borderColor:"#405A43",borderRadius: 26,padding:15,marginBottom:20},resultEyebrow:{color:C.accent,fontSize:9,fontWeight:"900",letterSpacing:1.3},resultTitle:{color:C.text,fontSize:17,fontWeight:"800",marginTop:7,marginBottom:12},
 metric:{backgroundColor:"#0D1927",borderWidth:1,borderColor:C.line,borderRadius:13,padding:13,marginTop:10},metricTitle:{color:C.text,fontSize:12,fontWeight:"800"},metricValues:{flexDirection:"row",gap:12,marginTop:12},metricColumn:{flex:1,minWidth:0},metricLabel:{color:C.muted,fontSize:8,fontWeight:"900",letterSpacing:1},metricValue:{color:C.text,fontSize:14,fontWeight:"800",marginTop:5},metricWinner:{color:C.accent,fontSize:11,fontWeight:"900",marginTop:12},metricExplanation:{color:C.muted,fontSize:10,lineHeight:15,marginTop:4},
 costSummary:{backgroundColor:"#0D1927",borderRadius:13,padding:12,marginTop:12},costRow:{flexDirection:"row",alignItems:"center",paddingVertical:7,borderBottomWidth:1,borderBottomColor:C.line},costLabel:{color:"#334E68",fontSize:9,flex:1},costValue:{color:C.text,fontSize:9,fontWeight:"700",width:94,textAlign:"right"},cashSummary:{flexDirection:"row",alignItems:"center",paddingTop:11,marginTop:5,borderTopWidth:1,borderTopColor:C.line},
 limitBox:{backgroundColor:"#282316",borderWidth:1,borderColor:"#62502B",borderRadius: 26,padding:13,marginTop:13},limitTitle:{color:C.warning,fontSize:9,fontWeight:"900",letterSpacing:1},limitText:{color:"#D6C9A7",fontSize:10,lineHeight:16,marginTop:6},limitation:{color:C.muted,fontSize:10,lineHeight:16,marginTop:8},footer:{color:"#66788D",fontSize:9,fontWeight:"700",letterSpacing:1,textAlign:"center",marginTop:18},
});
