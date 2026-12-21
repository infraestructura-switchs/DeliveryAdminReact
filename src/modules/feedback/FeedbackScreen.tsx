import { useEffect, useState } from 'react';
import { AdminTable, type TableColumn } from '../../shared/ui/AdminTable';
import { Notice } from '../../shared/forms/FormControls';
import { feedbackApi, type FeedbackRow } from '../../services/feedback-api';
import '../rates/rates.css';

type DisplayRow = FeedbackRow & { serial: number };

export default function FeedbackScreen() {
  const [rows, setRows] = useState<DisplayRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    feedbackApi.list().then(data => {
      if (active) setRows(data.map((row, index) => ({ ...row, serial: index + 1 })));
    }).catch(() => {
      if (active) setError('No fue posible cargar los comentarios.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const columns: TableColumn<DisplayRow>[] = [
    { key: 'serial', label: 'N.º', render: row => row.serial },
    { key: 'user_name', label: 'Nombre', render: row => row.user_name ?? '' },
    { key: 'user_mobile', label: 'Móvil', render: row => row.user_mobile ?? '' },
    { key: 'rate', label: 'Calificación', render: row => row.rate },
    { key: 'msg', label: 'Mensaje', render: row => row.msg ?? '' },
  ];

  return <section className="rates-page">
    <div className="dashboard-head"><div><span className="eyebrow">Clientes</span><h1>Comentarios</h1></div></div>
    {error && <Notice error>{error}</Notice>}
    <div className="panel rates-panel">
      {loading ? <p role="status">Cargando comentarios…</p> :
        <AdminTable label="Comentarios" rows={rows} columns={columns} rowKey={row => row.id}
          sort={null} onSort={() => undefined} empty="Sin comentarios." />}
    </div>
  </section>;
}
