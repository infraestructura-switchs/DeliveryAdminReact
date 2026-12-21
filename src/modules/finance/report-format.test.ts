import { describe, expect, it } from 'vitest';
import { reportMoney, reportNumber, reportStatusLabel } from './report-format';

describe('formato de reportes', () => {
  it('traduce estados conocidos y conserva los desconocidos', () => {
    expect(reportStatusLabel('COMPLETED')).toBe('Completado');
    expect(reportStatusLabel('cancelled')).toBe('Cancelado');
    expect(reportStatusLabel('otro')).toBe('otro');
  });
  it('formatea importes y cantidades sin modificar los valores', () => {
    expect(reportNumber(1234)).toBe(new Intl.NumberFormat('es-CO').format(1234));
    expect(reportMoney('1234.50')).toContain('234,50');
  });
});
