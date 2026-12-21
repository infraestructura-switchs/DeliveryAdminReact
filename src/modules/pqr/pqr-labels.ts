export const pqrStatuses:Record<string,string> = {abierta:'Abierta',en_atencion:'En atención',espera_cliente:'Espera del cliente',
  espera_repartidor:'Espera del repartidor',resuelta:'Resuelta',cerrada:'Cerrada'}
export const pqrStatusesEn:Record<string,string> = {abierta:'Open',en_atencion:'In progress',espera_cliente:'Waiting for customer',
  espera_repartidor:'Waiting for rider',resuelta:'Resolved',cerrada:'Closed'}
export const pqrStatusLabel=(s:string,english:boolean)=>(english?pqrStatusesEn:pqrStatuses)[s]??s
