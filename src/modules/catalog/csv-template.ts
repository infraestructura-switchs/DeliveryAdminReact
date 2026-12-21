export const catalogCsvHeaders = [
  'product name', 'product image', 'product_related_img', 'seller name', 'categoryid',
  'subcategoryid', 'small description', 'product range(join with $;)',
  'product price (join with $;)', 'in stock ? (yes=1 or no=0)',
  'status (publish=1 or unpublish=0)', 'discount', 'popular? (yes=1 or no=0)',
];

export function catalogCsvTemplate(): string {
  const examples = [
    ['Producto de ejemplo', 'ejemplo.jpg', '', 'Aliado de ejemplo', '1', '1', 'Descripción de ejemplo', 'Unidad$;Caja', '10$;20', '1', '1', '0', '0'],
    ['Segundo ejemplo', 'ejemplo-2.jpg', '', 'Aliado de ejemplo', '1', '1', 'Descripción de ejemplo', 'Unidad', '15', '1', '0', '0', '0'],
  ];
  return [catalogCsvHeaders, ...examples].map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n')+'\r\n';
}
