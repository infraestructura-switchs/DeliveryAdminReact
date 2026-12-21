import { Ban, CheckCircle2, CalendarDays, ClipboardList, DollarSign, TrendingUp } from 'lucide-react';
import type { Report } from '../../services/finance-api';
import { reportMoney, reportNumber, reportStatusLabel } from './report-format';
import './reports.css';

export function ReportsOverview({ report }: { report: Report }) {
  const metrics = [
    { label: 'Pedidos de hoy', value: reportNumber(report.createdToday), icon: ClipboardList },
    { label: 'Completados hoy', value: reportNumber(report.completedToday), icon: CheckCircle2 },
    { label: 'Cancelados hoy', value: reportNumber(report.cancelledToday), icon: Ban },
    { label: 'Completados en 7 días', value: reportNumber(report.completedWeek), icon: CalendarDays },
    { label: 'Ventas de hoy', value: reportMoney(report.salesToday), icon: DollarSign },
    { label: 'Ventas en 7 días', value: reportMoney(report.salesWeek), icon: TrendingUp },
  ];
  return <div className="reports-overview">
    <div className="report-metrics" aria-label="Resumen operativo">
      {metrics.map(({ label, value, icon: Icon }, index) => <article className="report-metric" data-tone={index} key={label}>
        <span className="report-icon"><Icon aria-hidden="true" /></span>
        <div><p>{label}</p><strong>{value}</strong></div>
      </article>)}
    </div>
    <div className="report-sections">
      <section className="panel report-section"><h2>Pedidos por estado</h2>
        {report.statuses.length ? <table><thead><tr><th>Estado</th><th>Pedidos</th></tr></thead><tbody>
          {report.statuses.map(s => <tr key={s.status}><td>{reportStatusLabel(s.status)}</td><td>{reportNumber(s.count)}</td></tr>)}
        </tbody></table> : <p>Sin pedidos disponibles.</p>}
      </section>
      <section className="panel report-section"><h2>Repartidores con más pedidos completados</h2>
        {report.riders.length ? <table><thead><tr><th>Repartidor</th><th>Completados</th></tr></thead><tbody>
          {report.riders.map((r, index) => <tr key={`${r.name}-${index}`}><td>{r.name}</td><td>{reportNumber(r.count)}</td></tr>)}
        </tbody></table> : <p>Sin repartidores disponibles.</p>}
      </section>
      <section className="panel report-section"><h2>Productos más pedidos</h2>
        {report.products.length ? <table><thead><tr><th>Producto</th><th>Cantidad</th><th>Ventas</th></tr></thead><tbody>
          {report.products.map((p, index) => <tr key={`${p.name}-${index}`}><td>{p.name}</td><td>{reportNumber(p.count)}</td><td>{reportMoney(p.revenue)}</td></tr>)}
        </tbody></table> : <p>Sin productos disponibles.</p>}
      </section>
    </div>
  </div>;
}
