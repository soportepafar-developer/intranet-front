export type CategoriaSolicitud = 'CLIENTE' | 'FORMACION' | 'CV';

export type ClasificacionCliente = 'Lead / Prospecto' | 'Cliente Existente' | 'Postulante';

export type ClasificacionBackend = 'Lead' | 'Cliente Existente' | 'Postulante';

export type CanalOrigen = 'Formulario Web' | 'Instagram' | 'LinkedIn' | 'Correo Info';

export type SitioOrigen = 'jpl' | '3d3';

export type EstadoSolicitud = 'Nuevo' | 'En revisión' | 'Respondido';

export type SlaNivel = 'verde' | 'amarillo' | 'rojo' | 'atendido';

export type SolicitudEventoTipo = 'respuesta' | 'cambio_estado' | 'nota';

export interface SolicitudAdjunto {
  id: number;
  campo?: string;
  nombre_original: string;
  mime: string;
  tamano: number;
  sha256?: string;
}

export interface SolicitudDatosExtra {
  puesto?: string;
  linkedin?: string;
  [key: string]: unknown;
}

export interface SolicitudEventoDto {
  id?: number;
  tipo: SolicitudEventoTipo;
  detalle: string;
  usuario?: string;
  creadoEn: string;
}

export interface ResponsableDto {
  id: number;
  name?: string;
  surname?: string;
  email?: string;
  displayName: string;
}

export interface SolicitudDto {
  id: number | string;
  correoId: number;
  estado: EstadoSolicitud;
  categoria: CategoriaSolicitud;
  clasificacion: ClasificacionBackend;
  responsable?: ResponsableDto | string | null;
  limiteDias: 2 | 3;
  slaHorasRestantes: number | null;
  atendidoEn?: string | null;
  intranetNotificada: boolean;
  sitio?: SitioOrigen;
  tipo?: string;
  asunto?: string | null;
  nombre: string;
  correo: string;
  telefono?: string | null;
  mensaje?: string | null;
  datos_extra?: SolicitudDatosExtra | null;
  correo_enviado?: boolean;
  error_envio?: string | null;
  creado_en: string;
  adjuntos?: SolicitudAdjunto[];
  historial?: SolicitudEventoDto[];
}

export interface InteraccionCliente {
  fecha: string;
  detalle: string;
  remitente?: string;
  tipo?: SolicitudEventoTipo;
}

export interface CurriculumInfo {
  archivo: string;
  profesion: string;
  experiencia: string;
  disponibilidad: string;
  pdfUrl?: string;
}

export interface Solicitud {
  id: string;
  backendId?: number | string;
  correoId?: number;
  sitio?: SitioOrigen;
  nombre: string;
  email: string;
  telefono?: string;
  empresa?: string;
  canal: CanalOrigen;
  categoria: CategoriaSolicitud;
  cliente: ClasificacionCliente;
  tipo: string;
  responsable: string;
  responsableId?: number | null;
  remitente: string;
  fechaRecepcion: string;
  slaHorasRestantes: number | null;
  slaLimiteDias: 2 | 3;
  estado: EstadoSolicitud;
  intranetNotificada: boolean;
  atendidoEn?: string | null;
  correoEnviado?: boolean;
  errorEnvio?: string | null;
  datosExtra?: SolicitudDatosExtra | null;
  adjuntos?: SolicitudAdjunto[];
  mensaje: string;
  autoRespuesta: string;
  cv: CurriculumInfo | null;
  historialPrevio: InteraccionCliente[];
}

export interface SolicitudesKpi {
  total: number;
  clientes: number;
  formacion: number;
  cv: number;
  alertasPlazo: number;
}
