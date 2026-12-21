import type { ReactNode } from 'react'
import './admin-table.css'

export type TableColumn<T> = {
  key: string
  label: string
  render: (row: T) => ReactNode
  sortable?: boolean
}

type Props<T> = {
  label: string
  rows: readonly T[]
  columns: readonly TableColumn<T>[]
  rowKey: (row: T) => string | number
  sort: { column: number; ascending: boolean } | null
  onSort: (column: number) => void
  empty: string
}

export function AdminTable<T>({ label, rows, columns, rowKey, sort, onSort, empty }: Props<T>) {
  return <div className="admin-table">
    <p className="admin-table-hint">Desliza la tabla para ver todas las columnas.</p>
    <div className="admin-table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead><tr>{columns.map((column, index) => <th key={column.key} scope="col"
          aria-sort={column.sortable ? sort?.column === index ? sort.ascending ? 'ascending' : 'descending' : 'none' : undefined}>
          {column.sortable ? <button type="button" className="admin-table-sort" onClick={() => onSort(index)}>{column.label}</button> : column.label}
        </th>)}</tr></thead>
        <tbody>
          {rows.map(row => <tr key={rowKey(row)}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>)}
          {!rows.length && <tr key="empty"><td colSpan={columns.length}>{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  </div>
}
