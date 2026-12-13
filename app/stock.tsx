import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { parseVehicleListingText } from '../src/domain/autofill/vehicle-autofill';
import {
  buildShareMessage,
  calculatePricingBands,
  daysInCurrentStatus,
  DEFAULT_PRICING_BAND_PERCENTS,
  estimateMargin,
  filterStock,
  parseStockBackup,
  realizedProfit,
  totalVehicleCosts,
  serializeStockBackup,
  STOCK_STATUS_LABELS,
  stockWarnings,
  type PricingBandPercents,
  type StockStatus,
  type StockVehicle,
} from '../src/domain/inventory/vehicle-stock';
import { parseBrazilianNumber } from '../src/domain/numbers/parse-brazilian-number';

const STORAGE_KEY = 'investigacar.stock.v1';
const STATUSES = Object.keys(STOCK_STATUS_LABELS) as StockStatus[];

interface StoredState {
  vehicles: StockVehicle[];
  pricingBandPercents: PricingBandPercents;
  contactPhone: string;
}

function money(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function optionalNumber(value: string): number | undefined {
  return value.trim() ? parseBrazilianNumber(value) : undefined;
}

export default function StockScreen() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [vehicles, setVehicles] = useState<StockVehicle[]>([]);
  const [contactPhone, setContactPhone] = useState('');
  const [repassePercent, setRepassePercent] = useState(String(DEFAULT_PRICING_BAND_PERCENTS.repasse));
  const [lojistaPercent, setLojistaPercent] = useState(String(DEFAULT_PRICING_BAND_PERCENTS.lojista));
  const [portalPercent, setPortalPercent] = useState(String(DEFAULT_PRICING_BAND_PERCENTS.portal));

  const [listing, setListing] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [modelYear, setModelYear] = useState('');
  const [askingPrice, setAskingPrice] = useState('');
  const [fipePrice, setFipePrice] = useState('');
  const [acquisitionPrice, setAcquisitionPrice] = useState('');
  const [odometerKm, setOdometerKm] = useState('');
  const [fuel, setFuel] = useState('');
  const [transmission, setTransmission] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [preparationCost, setPreparationCost] = useState('');
  const [commissionCost, setCommissionCost] = useState('');
  const [otherCosts, setOtherCosts] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [saleDate, setSaleDate] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [status, setStatus] = useState<StockStatus>('negotiation');
  const [editingId, setEditingId] = useState<string | undefined>();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | undefined>();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StockStatus | 'all'>('all');
  const [backupText, setBackupText] = useState('');
  const [message, setMessage] = useState('');

  const percents = useMemo<PricingBandPercents>(
    () => ({
      repasse: optionalNumber(repassePercent) ?? DEFAULT_PRICING_BAND_PERCENTS.repasse,
      lojista: optionalNumber(lojistaPercent) ?? DEFAULT_PRICING_BAND_PERCENTS.lojista,
      portal: optionalNumber(portalPercent) ?? DEFAULT_PRICING_BAND_PERCENTS.portal,
    }),
    [repassePercent, lojistaPercent, portalPercent],
  );

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const stored = JSON.parse(raw) as StoredState;
        setVehicles(stored.vehicles ?? []);
        setContactPhone(stored.contactPhone ?? '');
        if (stored.pricingBandPercents) {
          setRepassePercent(String(stored.pricingBandPercents.repasse));
          setLojistaPercent(String(stored.pricingBandPercents.lojista));
          setPortalPercent(String(stored.pricingBandPercents.portal));
        }
      })
      .catch(() => setMessage('Não consegui ler o estoque salvo neste aparelho.'))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const stored: StoredState = { vehicles, pricingBandPercents: percents, contactPhone };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored)).catch(() =>
      setMessage('Não consegui salvar neste aparelho. Exporte um backup.'),
    );
  }, [loaded, vehicles, percents, contactPhone]);

  const visibleVehicles = useMemo(
    () => filterStock(vehicles, query, statusFilter),
    [vehicles, query, statusFilter],
  );

  function fillFromListing() {
    const parsed = parseVehicleListingText(listing);
    if (parsed.make) setMake(parsed.make);
    if (parsed.model) setModel(parsed.model);
    if (parsed.modelYear) setModelYear(String(parsed.modelYear));
    if (parsed.askingPrice) setAskingPrice(String(parsed.askingPrice));
    if (parsed.odometerKm) setOdometerKm(String(parsed.odometerKm));
    setMessage(
      parsed.make || parsed.model
        ? 'Preenchi o que encontrei no anúncio. Confira e complete a FIPE.'
        : 'Não reconheci o veículo no texto. Preencha manualmente.',
    );
  }

  function clearForm() {
    setListing('');
    setMake('');
    setModel('');
    setModelYear('');
    setAskingPrice('');
    setFipePrice('');
    setAcquisitionPrice('');
    setOdometerKm('');
    setFuel('');
    setTransmission('');
    setNotes('');
    setPhotoUris([]);
    setPreparationCost('');
    setCommissionCost('');
    setOtherCosts('');
    setSalePrice('');
    setSaleDate('');
    setBuyerName('');
    setStatus('negotiation');
    setEditingId(undefined);
  }

  function saveVehicle() {
    try {
      const year = optionalNumber(modelYear);
      const price = optionalNumber(askingPrice);
      if (!make.trim() || !model.trim()) throw new Error('Informe marca e modelo.');
      if (!year || year < 1950 || year > new Date().getFullYear() + 1) {
        throw new Error('Informe um ano-modelo válido.');
      }
      if (!price || price <= 0) throw new Error('Informe o preço anunciado.');
      const now = new Date().toISOString();
      const existing = vehicles.find((vehicle) => vehicle.id === editingId);
      const vehicle: StockVehicle = {
        id: existing?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        make: make.trim(),
        model: model.trim(),
        modelYear: Math.round(year),
        askingPrice: price,
        fipePrice: optionalNumber(fipePrice),
        acquisitionPrice: optionalNumber(acquisitionPrice),
        odometerKm: optionalNumber(odometerKm),
        fuel: fuel.trim() || undefined,
        transmission: transmission.trim() || undefined,
        notes: notes.trim() || undefined,
        photoUris: photoUris.length ? photoUris : undefined,
        preparationCost: optionalNumber(preparationCost),
        commissionCost: optionalNumber(commissionCost),
        otherCosts: optionalNumber(otherCosts),
        salePrice: optionalNumber(salePrice),
        saleDate: saleDate.trim() || undefined,
        buyerName: buyerName.trim() || undefined,
        status,
        createdAt: existing?.createdAt ?? now,
        statusChangedAt:
          existing && existing.status === status ? existing.statusChangedAt : now,
        updatedAt: now,
      };
      setVehicles((current) =>
        existing
          ? current.map((item) => (item.id === vehicle.id ? vehicle : item))
          : [vehicle, ...current],
      );
      clearForm();
      setMessage(existing ? 'Veículo atualizado.' : 'Veículo salvo no estoque deste aparelho.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui salvar o veículo.');
    }
  }

  function editVehicle(vehicle: StockVehicle) {
    setEditingId(vehicle.id);
    setMake(vehicle.make);
    setModel(vehicle.model);
    setModelYear(String(vehicle.modelYear));
    setAskingPrice(String(vehicle.askingPrice));
    setFipePrice(vehicle.fipePrice ? String(vehicle.fipePrice) : '');
    setAcquisitionPrice(vehicle.acquisitionPrice ? String(vehicle.acquisitionPrice) : '');
    setOdometerKm(vehicle.odometerKm ? String(vehicle.odometerKm) : '');
    setFuel(vehicle.fuel ?? '');
    setTransmission(vehicle.transmission ?? '');
    setNotes(vehicle.notes ?? '');
    setPhotoUris(vehicle.photoUris ?? []);
    setPreparationCost(vehicle.preparationCost ? String(vehicle.preparationCost) : '');
    setCommissionCost(vehicle.commissionCost ? String(vehicle.commissionCost) : '');
    setOtherCosts(vehicle.otherCosts ? String(vehicle.otherCosts) : '');
    setSalePrice(vehicle.salePrice ? String(vehicle.salePrice) : '');
    setSaleDate(vehicle.saleDate ?? '');
    setBuyerName(vehicle.buyerName ?? '');
    setStatus(vehicle.status);
    setMessage('Editando veículo. Altere e toque em salvar.');
  }

  async function pickVehiclePhotos() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage('Permita o acesso às fotos para salvar imagens do veículo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 6,
      quality: 0.92,
    });
    if (result.canceled) return;
    const saved: string[] = [];
    for (const asset of result.assets.slice(0, 6)) {
      try {
        if (FileSystem.documentDirectory) {
          const directory = `${FileSystem.documentDirectory}vehicle-photos/`;
          await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
          const extension = asset.uri.split('.').pop()?.split('?')[0] || 'jpg';
          const destination = `${directory}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
          await FileSystem.copyAsync({ from: asset.uri, to: destination });
          saved.push(destination);
        } else {
          saved.push(asset.uri);
        }
      } catch {
        saved.push(asset.uri);
      }
    }
    setPhotoUris((current) => [...current, ...saved].slice(0, 6));
    setMessage(`${saved.length} foto(s) vinculada(s) ao veículo.`);
  }

  function changeStatus(vehicle: StockVehicle, nextStatus: StockStatus) {
    const now = new Date().toISOString();
    setVehicles((current) =>
      current.map((item) =>
        item.id === vehicle.id
          ? { ...item, status: nextStatus, statusChangedAt: now, updatedAt: now }
          : item,
      ),
    );
  }

  function deleteVehicle(vehicle: StockVehicle) {
    if (confirmDeleteId !== vehicle.id) {
      setConfirmDeleteId(vehicle.id);
      return;
    }
    setVehicles((current) => current.filter((item) => item.id !== vehicle.id));
    setConfirmDeleteId(undefined);
    setMessage('Veículo excluído do estoque.');
  }

  async function shareVehicle(vehicle: StockVehicle) {
    await Share.share({
      title: `${vehicle.make} ${vehicle.model}`,
      message: buildShareMessage(vehicle, contactPhone),
    });
  }

  async function exportBackup() {
    const text = serializeStockBackup({
      exportedAt: new Date().toISOString(),
      vehicles,
      pricingBandPercents: percents,
      contactPhone: contactPhone || undefined,
    });
    setBackupText(text);
    await Share.share({ title: 'Backup InvestigaCar', message: text });
  }

  function importBackup() {
    try {
      const backup = parseStockBackup(backupText);
      setVehicles(backup.vehicles);
      setRepassePercent(String(backup.pricingBandPercents.repasse));
      setLojistaPercent(String(backup.pricingBandPercents.lojista));
      setPortalPercent(String(backup.pricingBandPercents.portal));
      setContactPhone(backup.contactPhone ?? '');
      setMessage(`Backup importado: ${backup.vehicles.length} veículo(s).`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui importar o backup.');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>ESTOQUE E REPASSE</Text>
      <Text style={styles.title}>Seus veículos, preço e negociação</Text>
      <Text style={styles.subtitle}>
        Tudo fica salvo neste aparelho. Sem login, sem servidor e sem custo. As faixas são
        percentuais editáveis sobre a FIPE que você informar — a conta fica visível.
      </Text>

      {message ? <Text style={styles.message}>{message}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{editingId ? 'Editar veículo' : 'Cadastrar rápido'}</Text>
        <Text style={styles.label}>Cole o texto do anúncio</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={listing}
          onChangeText={setListing}
          placeholder="Ex.: BMW 320i 2024, 58.000 km, R$ 230.000"
          multiline
        />
        <Pressable style={styles.secondaryButton} onPress={fillFromListing}>
          <Text style={styles.secondaryButtonText}>Preencher automaticamente</Text>
        </Pressable>

        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={styles.label}>Marca</Text>
            <TextInput style={styles.input} value={make} onChangeText={setMake} placeholder="BMW" />
          </View>
          <View style={styles.half}>
            <Text style={styles.label}>Modelo / versão</Text>
            <TextInput style={styles.input} value={model} onChangeText={setModel} placeholder="320i M Sport" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={styles.label}>Ano-modelo</Text>
            <TextInput style={styles.input} value={modelYear} onChangeText={setModelYear} keyboardType="numeric" placeholder="2024" />
          </View>
          <View style={styles.half}>
            <Text style={styles.label}>Preço anunciado (R$)</Text>
            <TextInput style={styles.input} value={askingPrice} onChangeText={setAskingPrice} keyboardType="numeric" placeholder="230.000" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={styles.label}>FIPE informada (R$)</Text>
            <TextInput style={styles.input} value={fipePrice} onChangeText={setFipePrice} keyboardType="numeric" placeholder="305.638" />
          </View>
          <View style={styles.half}>
            <Text style={styles.label}>Custo de aquisição (opcional)</Text>
            <TextInput style={styles.input} value={acquisitionPrice} onChangeText={setAcquisitionPrice} keyboardType="numeric" placeholder="210.000" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={styles.label}>Quilometragem</Text>
            <TextInput style={styles.input} value={odometerKm} onChangeText={setOdometerKm} keyboardType="numeric" placeholder="58.000" />
          </View>
          <View style={styles.half}>
            <Text style={styles.label}>Combustível</Text>
            <TextInput style={styles.input} value={fuel} onChangeText={setFuel} placeholder="Flex" />
          </View>
        </View>
        <Text style={styles.label}>Câmbio</Text>
        <TextInput style={styles.input} value={transmission} onChangeText={setTransmission} placeholder="Automática" />
        <Text style={styles.label}>Observações para o anúncio</Text>
        <TextInput style={[styles.input, styles.multiline]} value={notes} onChangeText={setNotes} placeholder="Revisões na concessionária, IPVA pago, manual e chave reserva" multiline />

        <Text style={styles.label}>Fotos do veículo</Text>
        {photoUris.length ? (
          <View style={styles.photoRow}>
            {photoUris.map((uri) => (
              <Pressable key={uri} onPress={() => setPhotoUris((current) => current.filter((item) => item !== uri))}>
                <Image source={{ uri }} style={styles.photoThumb} />
                <Text style={styles.photoRemove}>Remover</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Pressable style={styles.secondaryButton} onPress={pickVehiclePhotos}>
          <Text style={styles.secondaryButtonText}>
            {photoUris.length ? `Adicionar fotos (${photoUris.length}/6)` : 'Adicionar até 6 fotos'}
          </Text>
        </Pressable>

        <Text style={styles.label}>Custos reais</Text>
        <View style={styles.row}>
          <View style={styles.third}>
            <Text style={styles.label}>Preparação</Text>
            <TextInput style={styles.input} value={preparationCost} onChangeText={setPreparationCost} keyboardType="numeric" placeholder="0" />
          </View>
          <View style={styles.third}>
            <Text style={styles.label}>Comissão</Text>
            <TextInput style={styles.input} value={commissionCost} onChangeText={setCommissionCost} keyboardType="numeric" placeholder="0" />
          </View>
          <View style={styles.third}>
            <Text style={styles.label}>Outros</Text>
            <TextInput style={styles.input} value={otherCosts} onChangeText={setOtherCosts} keyboardType="numeric" placeholder="0" />
          </View>
        </View>

        <Text style={styles.label}>Resultado da venda</Text>
        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={styles.label}>Preço vendido (R$)</Text>
            <TextInput style={styles.input} value={salePrice} onChangeText={setSalePrice} keyboardType="numeric" placeholder="Preencher ao vender" />
          </View>
          <View style={styles.half}>
            <Text style={styles.label}>Data da venda</Text>
            <TextInput style={styles.input} value={saleDate} onChangeText={setSaleDate} placeholder="DD/MM/AAAA" />
          </View>
        </View>
        <Text style={styles.label}>Comprador</Text>
        <TextInput style={styles.input} value={buyerName} onChangeText={setBuyerName} placeholder="Nome do comprador" />

        <Text style={styles.label}>Status</Text>
        <View style={styles.chips}>
          {STATUSES.map((item) => (
            <Pressable
              key={item}
              style={[styles.chip, status === item && styles.chipActive]}
              onPress={() => setStatus(item)}
            >
              <Text style={[styles.chipText, status === item && styles.chipTextActive]}>
                {STOCK_STATUS_LABELS[item]}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={styles.primaryButton} onPress={saveVehicle}>
          <Text style={styles.primaryButtonText}>{editingId ? 'Salvar alterações' : 'Salvar no estoque'}</Text>
        </Pressable>
        {editingId ? (
          <Pressable style={styles.secondaryButton} onPress={clearForm}>
            <Text style={styles.secondaryButtonText}>Cancelar edição</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Suas faixas de preço</Text>
        <Text style={styles.help}>Percentual da FIPE. Ajuste para a sua região e operação.</Text>
        <View style={styles.row}>
          <View style={styles.third}>
            <Text style={styles.label}>Repasse %</Text>
            <TextInput style={styles.input} value={repassePercent} onChangeText={setRepassePercent} keyboardType="numeric" />
          </View>
          <View style={styles.third}>
            <Text style={styles.label}>Lojista %</Text>
            <TextInput style={styles.input} value={lojistaPercent} onChangeText={setLojistaPercent} keyboardType="numeric" />
          </View>
          <View style={styles.third}>
            <Text style={styles.label}>Portal %</Text>
            <TextInput style={styles.input} value={portalPercent} onChangeText={setPortalPercent} keyboardType="numeric" />
          </View>
        </View>
        <Text style={styles.label}>Contato para propostas</Text>
        <TextInput style={styles.input} value={contactPhone} onChangeText={setContactPhone} keyboardType="phone-pad" placeholder="(11) 99999-9999" />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Estoque ({vehicles.length})</Text>
        <Pressable style={styles.secondaryButton} onPress={() => router.push('/catalog')}>
          <Text style={styles.secondaryButtonText}>Montar catálogo de vários carros</Text>
        </Pressable>
        <TextInput style={styles.input} value={query} onChangeText={setQuery} placeholder="Buscar marca, modelo, ano..." />
        <View style={styles.chips}>
          <Pressable style={[styles.chip, statusFilter === 'all' && styles.chipActive]} onPress={() => setStatusFilter('all')}>
            <Text style={[styles.chipText, statusFilter === 'all' && styles.chipTextActive]}>Todos</Text>
          </Pressable>
          {STATUSES.map((item) => (
            <Pressable key={item} style={[styles.chip, statusFilter === item && styles.chipActive]} onPress={() => setStatusFilter(item)}>
              <Text style={[styles.chipText, statusFilter === item && styles.chipTextActive]}>{STOCK_STATUS_LABELS[item]}</Text>
            </Pressable>
          ))}
        </View>

        {!loaded ? <Text style={styles.help}>Carregando estoque...</Text> : null}
        {loaded && visibleVehicles.length === 0 ? (
          <Text style={styles.help}>Nenhum veículo aqui ainda. Cole um anúncio acima para começar.</Text>
        ) : null}

        {visibleVehicles.map((vehicle) => {
          const bands = vehicle.fipePrice
            ? calculatePricingBands(vehicle.fipePrice, percents)
            : undefined;
          const margin = estimateMargin(vehicle, percents);
          const warnings = stockWarnings(vehicle);
          return (
            <View key={vehicle.id} style={styles.vehicle}>
              <View style={styles.vehicleHeader}>
                <Text style={styles.vehicleTitle}>
                  {vehicle.make} {vehicle.model}
                </Text>
                <Text style={styles.statusBadge}>{STOCK_STATUS_LABELS[vehicle.status]}</Text>
              </View>
              {vehicle.photoUris?.[0] ? (
                <Image source={{ uri: vehicle.photoUris[0] }} style={styles.vehiclePhoto} resizeMode="cover" />
              ) : null}
              <Text style={styles.vehicleMeta}>
                {vehicle.modelYear}
                {vehicle.fuel ? ` • ${vehicle.fuel}` : ''}
                {vehicle.transmission ? ` • ${vehicle.transmission}` : ''}
                {vehicle.odometerKm !== undefined
                  ? ` • ${vehicle.odometerKm.toLocaleString('pt-BR')} km`
                  : ''}
              </Text>
              <Text style={styles.vehiclePrice}>{money(vehicle.askingPrice)}</Text>
              <Text style={styles.help}>
                {daysInCurrentStatus(vehicle)} dia(s) neste status
                {vehicle.fipePrice ? ` • FIPE informada: ${money(vehicle.fipePrice)}` : ' • FIPE não informada'}
              </Text>

              {bands ? (
                <View style={styles.bands}>
                  <Text style={styles.band}>Repasse ({percents.repasse}%): {money(bands.repasse)}</Text>
                  <Text style={styles.band}>Lojista ({percents.lojista}%): {money(bands.lojista)}</Text>
                  <Text style={styles.band}>Portal ({percents.portal}%): {money(bands.portal)}</Text>
                </View>
              ) : null}
              {margin ? (
                <Text style={styles.margin}>
                  Margem estimada: {money(margin.amount)} ({margin.percent.toFixed(1)}%)
                  {margin.basis === 'repasse-band' ? ' sobre o teto de repasse' : ' sobre o custo informado'}
                </Text>
              ) : null}
              {totalVehicleCosts(vehicle) > 0 ? (
                <Text style={styles.help}>Custos reais registrados: {money(totalVehicleCosts(vehicle))}</Text>
              ) : null}
              {realizedProfit(vehicle) ? (
                <Text style={styles.margin}>
                  Lucro realizado: {money(realizedProfit(vehicle)!.amount)} ({realizedProfit(vehicle)!.percent.toFixed(1)}%)
                  {vehicle.saleDate ? ` • vendido em ${vehicle.saleDate}` : ''}
                  {vehicle.buyerName ? ` • ${vehicle.buyerName}` : ''}
                </Text>
              ) : vehicle.salePrice ? (
                <Text style={styles.help}>Vendido por {money(vehicle.salePrice)}. Informe o custo de aquisição para calcular o lucro.</Text>
              ) : null}
              {warnings.map((warning) => (
                <Text key={warning} style={styles.warning}>⚠️ {warning}</Text>
              ))}

              <View style={styles.chips}>
                {STATUSES.filter((item) => item !== vehicle.status).map((item) => (
                  <Pressable key={item} style={styles.chip} onPress={() => changeStatus(vehicle, item)}>
                    <Text style={styles.chipText}>{STOCK_STATUS_LABELS[item]}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable style={styles.shareButton} onPress={() => shareVehicle(vehicle)}>
                <Text style={styles.primaryButtonText}>Compartilhar mensagem</Text>
              </Pressable>
              <Pressable
                style={styles.storyButton}
                onPress={() => router.push({ pathname: '/story', params: { vehicleId: vehicle.id } })}
              >
                <Text style={styles.primaryButtonText}>Gerar Story</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => router.push({ pathname: '/leads', params: { vehicleId: vehicle.id } })}
              >
                <Text style={styles.secondaryButtonText}>Novo lead deste veículo</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryButton}
                onPress={() => router.push({ pathname: '/proposal', params: { vehicleId: vehicle.id } })}
              >
                <Text style={styles.secondaryButtonText}>Gerar proposta</Text>
              </Pressable>
              <View style={styles.row}>
                <Pressable style={[styles.secondaryButton, styles.half]} onPress={() => editVehicle(vehicle)}>
                  <Text style={styles.secondaryButtonText}>Editar</Text>
                </Pressable>
                <Pressable style={[styles.dangerButton, styles.half]} onPress={() => deleteVehicle(vehicle)}>
                  <Text style={styles.dangerButtonText}>
                    {confirmDeleteId === vehicle.id ? 'Confirmar exclusão' : 'Excluir'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Backup</Text>
        <Text style={styles.help}>
          Exporte para guardar ou trocar de aparelho. Para importar, cole o backup e toque em importar.
        </Text>
        <TextInput
          style={[styles.input, styles.backupInput]}
          value={backupText}
          onChangeText={setBackupText}
          placeholder="Backup em texto aparecerá aqui"
          multiline
        />
        <Pressable style={styles.secondaryButton} onPress={exportBackup}>
          <Text style={styles.secondaryButtonText}>Exportar backup</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={importBackup}>
          <Text style={styles.secondaryButtonText}>Importar backup colado</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F7FB' },
  content: { padding: 20, paddingBottom: 40 },
  eyebrow: { color: '#2563EB', fontWeight: '800', letterSpacing: 1 },
  title: { color: '#0F172A', fontSize: 30, fontWeight: '900', marginTop: 6 },
  subtitle: { color: '#475569', fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 16 },
  message: {
    backgroundColor: '#DBEAFE',
    color: '#1E3A8A',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { color: '#0F172A', fontSize: 21, fontWeight: '900', marginBottom: 12 },
  label: { color: '#334155', fontWeight: '800', marginTop: 12, marginBottom: 6 },
  help: { color: '#64748B', lineHeight: 20, marginTop: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#0F172A',
    fontSize: 16,
  },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  backupInput: { minHeight: 110, textAlignVertical: 'top', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  third: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#334155', fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  primaryButton: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    padding: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  shareButton: {
    backgroundColor: '#16A34A',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    marginTop: 14,
  },
  storyButton: {
    backgroundColor: '#E11D48',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: 14,
    padding: 13,
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: '#EFF6FF',
  },
  secondaryButtonText: { color: '#1D4ED8', fontWeight: '900' },
  dangerButton: {
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 14,
    padding: 13,
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: '#FEF2F2',
  },
  dangerButtonText: { color: '#B91C1C', fontWeight: '900' },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  photoThumb: { width: 82, height: 82, borderRadius: 12, backgroundColor: '#E2E8F0' },
  photoRemove: { color: '#B91C1C', fontWeight: '800', textAlign: 'center', marginTop: 4 },
  vehiclePhoto: { width: '100%', height: 190, borderRadius: 14, marginTop: 12, backgroundColor: '#E2E8F0' },
  vehicle: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 16,
    marginTop: 16,
  },
  vehicleHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  vehicleTitle: { flex: 1, color: '#0F172A', fontSize: 19, fontWeight: '900' },
  statusBadge: {
    color: '#9A3412',
    backgroundColor: '#FFEDD5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontWeight: '900',
    overflow: 'hidden',
  },
  vehicleMeta: { color: '#64748B', marginTop: 4 },
  vehiclePrice: { color: '#2563EB', fontSize: 24, fontWeight: '900', marginTop: 8 },
  bands: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, marginTop: 10 },
  band: { color: '#334155', fontWeight: '800', marginVertical: 2 },
  margin: { color: '#15803D', fontWeight: '900', marginTop: 10 },
  warning: { color: '#92400E', backgroundColor: '#FEF3C7', borderRadius: 10, padding: 10, marginTop: 8 },
});
