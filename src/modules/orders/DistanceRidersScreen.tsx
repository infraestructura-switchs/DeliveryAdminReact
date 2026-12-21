import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { FormField, Notice } from '../../shared/forms/FormControls';
import { riderDistanceApi, type DistanceOrderOption, type NearbyRider, type RiderDistanceInput, type RiderDistanceResult } from '../../services/rider-distance-api';
import '../../shared/forms/forms.css';
import '../rates/rates.css';

const message: Record<RiderDistanceResult['status'], string> = {
  ready: '',
  'coordinates-required': 'Selecciona un pedido con ubicación o escribe coordenadas.',
  'geocoding-pending': 'La búsqueda por dirección requiere geocodificación externa. No se consultó ningún servicio.',
  'order-no-gps': 'El pedido seleccionado no tiene coordenadas GPS.',
  'order-not-found': 'No se encontró el pedido seleccionado.',
  'no-online-gps-riders': 'No hay repartidores activos con coordenadas GPS disponibles.',
};

export default function DistanceRidersScreen() {
  const [params] = useSearchParams();
  const [orders, setOrders] = useState<DistanceOrderOption[]>([]);
  const [oid, setOid] = useState(params.get('oid') ?? '0');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [result, setResult] = useState<RiderDistanceResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    riderDistanceApi.options().then(rows => { if (active) setOrders(rows); })
      .catch(() => { if (active) setError('No fue posible cargar pedidos con coordenadas.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function search(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setResult(null);
    const input: RiderDistanceInput = { oid, address, city, latitudDestino: latitude, longitudDestino: longitude, search_riders: true };
    try { setResult(await riderDistanceApi.search(input)); }
    catch { setError('No fue posible consultar repartidores.'); }
    finally { setBusy(false); }
  }

  const rankedRows = result?.ranked.map((row, index) => ({ ...row, rank: index + 1 })) ?? [];
  const columns: TableColumn<NearbyRider & { rank: number }>[] = [
    { key: 'rank', label: '#', render: row => row.rank },
    { key: 'name', label: 'Repartidor', render: row => <><strong>{row.name}</strong>{row.mobile && <><br /><small>{row.mobile}</small></>}</> },
    { key: 'neighborhood', label: 'Barrio', render: row => row.neighborhood ?? '—' },
    { key: 'active_orders', label: 'Pedidos activos', render: row => row.active_orders },
    { key: 'distance_km', label: 'Distancia', render: row => <strong>{row.distance_km.toFixed(2)} km</strong> },
    { key: 'actions', label: '', render: () => oid !== '0' ? <Link className="button small" to={'/pantallas/assign_delivery_boy?oid=' + encodeURIComponent(oid)}>Asignar</Link> : '' },
  ];

  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Pedidos y asignaciones</span><h1>Distancia a repartidores</h1></div>
      <Link className="button" to="/pantallas/riders_map">Mapa de repartidores</Link>
    </div>
    {error && <Notice error>{error}</Notice>}
    <form className="panel rates-panel" onSubmit={event => void search(event)}>
      <div className="form-grid">
        <FormField label="Pedido con GPS"><select value={oid} onChange={event => setOid(event.target.value)}>
          <option value="0">Seleccione</option>{orders.map(order => <option key={order.id} value={order.id}>{order.oid || `#${order.id}`} · {order.status} · {order.address.slice(0, 40)}</option>)}
        </select></FormField>
        <FormField label="Dirección de destino"><input value={address} onChange={event => setAddress(event.target.value)} placeholder="Dirección" /></FormField>
        <FormField label="Ciudad (opcional)"><input value={city} onChange={event => setCity(event.target.value)} placeholder="Tuluá" /></FormField>
        <FormField label="Latitud"><input value={latitude} onChange={event => setLatitude(event.target.value)} placeholder="4.08" /></FormField>
        <FormField label="Longitud"><input value={longitude} onChange={event => setLongitude(event.target.value)} placeholder="-76.19" /></FormField>
      </div>
      {loading && <p role="status">Cargando pedidos…</p>}
      <div className="form-actions"><button className="button primary" disabled={busy || loading}>Buscar repartidores</button></div>
    </form>
    {result?.info && <Notice>{result.info}</Notice>}
    {result?.warning && <Notice error>{message[result.warning]}</Notice>}
    {result && result.status !== 'ready' && !result.warning && <Notice error>{message[result.status]}</Notice>}
    {result?.status === 'ready' && <div className="panel rates-panel">
      <AdminTable label="Repartidores ordenados por distancia" rows={rankedRows} columns={columns} rowKey={row => row.id}
        sort={null} onSort={() => undefined} empty={message['no-online-gps-riders']} />
    </div>}
  </section>;
}
