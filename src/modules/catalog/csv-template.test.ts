import { describe, expect, it } from 'vitest';
import { catalogCsvHeaders, catalogCsvTemplate } from './csv-template';

describe('plantilla CSV de productos', () => {
  it('conserva los trece encabezados y el separador de presentaciones', () => {
    expect(catalogCsvHeaders).toHaveLength(13);
    expect(catalogCsvHeaders[3]).toBe('seller name');
    expect(catalogCsvTemplate()).toContain('"product range(join with $;)"');
    expect(catalogCsvTemplate()).toContain('"product price (join with $;)"');
    expect(catalogCsvTemplate().trim().split('\r\n')).toHaveLength(3);
    expect(catalogCsvTemplate().trim().split('\r\n').map(row => row.split(',').length)).toEqual([13,13,13]);
    expect(catalogCsvTemplate().endsWith('\r\n')).toBe(true);
  });
});
