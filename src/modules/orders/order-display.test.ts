import {describe,expect,it} from 'vitest'
import {matchesOrder,orderCode,orderDate,orderDisplayDate} from './order-display'

describe('identificación y fechas de pedidos',()=>{
 const order={id:20,oid:'#1a291027796450522',ddate:'2030-01-01',order_date:'2026-12-20'}
 it('presenta un único prefijo sin modificar el código',()=>{
  expect(orderCode('##1a291027796450522',20)).toBe('#1a291027796450522')
  expect(orderCode(null,20)).toBe('#20')
 })
 it('distingue programación y creación sin desplazar el día por zona horaria',()=>{
  expect(orderDisplayDate(order)).toMatchObject({label:'Entrega programada',value:expect.stringContaining('2030')})
  expect(orderDisplayDate({...order,ddate:''})).toMatchObject({label:'Fecha de creación',value:expect.stringContaining('2026')})
  expect(orderDate('2026-02-30')).toBe('—')
 })
 it('busca identificadores completos y permite desambiguar con id o código',()=>{
  expect(matchesOrder(order,'id:20')).toBe(true)
  expect(matchesOrder(order,'#1a291027796450522')).toBe(true)
  expect(matchesOrder(order,'código:1a291027796450522')).toBe(true)
  expect(matchesOrder(order,'id:2')).toBe(false)
  expect(matchesOrder(order,'#20')).toBe(false)
 })
})
