import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import {
  ClasificacionCliente,
  EstadoSolicitud,
  Solicitud,
  SolicitudDto,
  SolicitudesKpi,
} from '../../models/solicitud';
import { environment } from '../../../environments/environment';

const MOCK_SOLICITUDES: Solicitud[] = [
  {
    id: 'SOL-105',
    nombre: 'Lucía Fernández',
    email: 'lucia.f@clinica.com',
    telefono: '+58 414 221 9834',
    empresa: 'Clínica Santa María',
    canal: 'LinkedIn',
    categoria: 'CLIENTE',
    cliente: 'Lead / Prospecto',
    tipo: 'Información Comercial',
    responsable: 'Yamile (Operaciones)',
    remitente: 'info@ponasociado.com',
    fechaRecepcion: '2026-11-19 08:30',
    slaHorasRestantes: 44.5,
    slaLimiteDias: 2,
    estado: 'Nuevo',
    intranetNotificada: true,
    mensaje:
      'Hola, vimos su publicación en LinkedIn y queremos cotizar servicios de laboratorio para nuestra clínica.',
    autoRespuesta:
      'Lucía, gracias por escribirnos. Tu requerimiento será atendido en un periodo no mayor a 2 días.',
    cv: null,
    historialPrevio: [
      {
        fecha: '2026-10-02',
        detalle: 'Descargó brochure de servicios desde Formulario Web.',
      },
    ],
  },
  {
    id: 'SOL-104',
    nombre: 'Marcos Rivas',
    email: 'mrivas@instituto.edu',
    telefono: '+58 412 889 1102',
    empresa: 'Instituto BioSalud',
    canal: 'Instagram',
    categoria: 'FORMACION',
    cliente: 'Cliente Existente',
    tipo: 'Formación / Cursos',
    responsable: 'Nicolás (Formación)',
    remitente: 'programacion@ponasociado.com',
    fechaRecepcion: '2026-11-17 11:15',
    slaHorasRestantes: 5.2,
    slaLimiteDias: 2,
    estado: 'En revisión',
    intranetNotificada: true,
    mensaje:
      'Ya somos clientes, necesitamos fechas del próximo curso de formación técnica para 10 personas.',
    autoRespuesta:
      'Marcos, gracias por escribirnos. Tu consulta fue derivada a Formación. Responderemos en máx. 2 días.',
    cv: null,
    historialPrevio: [
      {
        fecha: '2026-08-15',
        detalle: 'Curso completado: Bioseguridad Nivel II (8 participantes).',
      },
      {
        fecha: '2026-03-10',
        detalle: 'Cotización aprobada: Análisis de muestras.',
      },
    ],
  },
  {
    id: 'SOL-103',
    nombre: 'Ana Sofía Pérez',
    email: 'anaperez.bio@gmail.com',
    telefono: '+58 424 771 0043',
    canal: 'Correo Info',
    categoria: 'CV',
    cliente: 'Postulante',
    tipo: 'Empleo / Laboratorio',
    responsable: 'Isamar (Talento Humano)',
    remitente: 'talentohumano@ponasociado.com',
    fechaRecepcion: '2026-11-18 16:00',
    slaHorasRestantes: 62.0,
    slaLimiteDias: 3,
    estado: 'Nuevo',
    intranetNotificada: true,
    mensaje:
      'Adjunto mi hoja de vida para la vacante de tiempo completo en el laboratorio.',
    autoRespuesta:
      'Ana Sofía, hemos recibido tu postulación y CV. Administración responderá en un plazo máximo de 3 días.',
    cv: {
      archivo: 'CV_Ana_Sofia_Perez_2026.pdf',
      profesion: 'Bioanalista / Lic. en Biología',
      experiencia: '4 años en laboratorio clínico y control de calidad',
      disponibilidad: 'Inmediata (Tiempo completo)',
    },
    historialPrevio: [],
  },
  {
    id: 'SOL-102',
    nombre: 'Diego Torres',
    email: 'dtorres@correo.com',
    telefono: '+58 416 330 4412',
    canal: 'Formulario Web',
    categoria: 'FORMACION',
    cliente: 'Lead / Prospecto',
    tipo: 'Formación / Cursos',
    responsable: 'Nicolás (Formación)',
    remitente: 'programacion@ponasociado.com',
    fechaRecepcion: '2026-11-17 07:00',
    slaHorasRestantes: -2.5,
    slaLimiteDias: 2,
    estado: 'Nuevo',
    intranetNotificada: true,
    mensaje: 'Quisiera saber si tienen algún curso abierto este mes.',
    autoRespuesta:
      'Diego, gracias por escribirnos. Responderemos en un periodo no mayor a 2 días.',
    cv: null,
    historialPrevio: [],
  },
  {
    id: 'SOL-101',
    nombre: 'Valeria Gómez',
    email: 'vgomez.lab@gmail.com',
    telefono: '+58 412 901 3321',
    canal: 'Correo Info',
    categoria: 'CV',
    cliente: 'Postulante',
    tipo: 'Empleo / Administración',
    responsable: 'Isamar (Talento Humano)',
    remitente: 'talentohumano@ponasociado.com',
    fechaRecepcion: '2026-11-16 14:20',
    slaHorasRestantes: 7.5,
    slaLimiteDias: 3,
    estado: 'En revisión',
    intranetNotificada: true,
    mensaje: 'Postulación para auxiliar administrativo en laboratorio.',
    autoRespuesta:
      'Valeria, recibimos tu postulación. Plazo máximo de respuesta: 3 días.',
    cv: {
      archivo: 'CV_Valeria_Gomez.pdf',
      profesion: 'TSU en Administración / Asistente de Laboratorio',
      experiencia: '2 años en gestión de muestras y facturación',
      disponibilidad: 'Inmediata',
    },
    historialPrevio: [],
  },
  {
    id: 'SOL-100',
    nombre: 'Corporación Médica del Este',
    email: 'compras@corpomedica.com',
    telefono: '+58 212 993 4510',
    empresa: 'Corporación Médica del Este',
    canal: 'Correo Info',
    categoria: 'CLIENTE',
    cliente: 'Cliente Existente',
    tipo: 'Renovación de Contrato',
    responsable: 'Yamile (Operaciones)',
    remitente: 'info@ponasociado.com',
    fechaRecepcion: '2026-11-18 09:00',
    slaHorasRestantes: 24.0,
    slaLimiteDias: 2,
    estado: 'Respondido',
    intranetNotificada: true,
    mensaje:
      'Solicitamos actualización de tarifas 2027 para nuestro convenio anual de análisis.',
    autoRespuesta:
      'Gracias por contactarnos. Tu solicitud será atendida en un plazo máximo de 2 días.',
    cv: null,
    historialPrevio: [
      {
        fecha: '2026-11-18',
        detalle: 'Respuesta enviada con propuesta comercial adjunta.',
        remitente: 'info@ponasociado.com',
      },
      {
        fecha: '2025-11-20',
        detalle: 'Firma de convenio anual de análisis clínicos.',
      },
    ],
  },
];

@Injectable({
  providedIn: 'root',
})
export class SolicitudesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/solicitudes`;

  private readonly solicitudesSubject = new BehaviorSubject<Solicitud[]>(
    structuredClone(MOCK_SOLICITUDES)
  );

  getSolicitudes$(): Observable<Solicitud[]> {
    return this.solicitudesSubject.asObservable();
  }

  getSnapshot(): Solicitud[] {
    return this.solicitudesSubject.getValue();
  }

  /**
   * Sincroniza la lista desde el backend (`/api/solicitudes`).
   * Si el endpoint aún no está disponible, conserva el estado local actual.
   */
  cargarDesdeApi(): Observable<Solicitud[]> {
    return this.http.get<{ data?: SolicitudDto[] } | SolicitudDto[]>(this.baseUrl).pipe(
      map((res) => {
        const rows = Array.isArray(res) ? res : (res?.data ?? []);
        return rows.map((dto) => this.mapSolicitudFromApi(dto));
      }),
      tap((solicitudes) => this.solicitudesSubject.next(solicitudes)),
      catchError(() => of(this.getSnapshot()))
    );
  }

  getAdjuntoUrl(adjuntoId: number): string {
    return `${this.baseUrl}/adjuntos/${adjuntoId}`;
  }

  cargarDetalle(backendId: number | string): Observable<Solicitud | null> {
    return this.http.get<{ data?: SolicitudDto } | SolicitudDto>(`${this.baseUrl}/${backendId}`).pipe(
      map((res) => {
        const dto = (res && 'data' in res && res.data ? res.data : res) as SolicitudDto;
        return dto ? this.mapSolicitudFromApi(dto) : null;
      }),
      catchError(() => of(null))
    );
  }

  descargarAdjuntoBlob(adjuntoId: number): Observable<Blob> {
    return this.http.get(this.getAdjuntoUrl(adjuntoId), { responseType: 'blob' });
  }

  mapSolicitudFromApi(dto: SolicitudDto): Solicitud {
    const clasificacion: ClasificacionCliente =
      dto.clasificacion === 'Lead' ? 'Lead / Prospecto' : dto.clasificacion;

    const firstAdjunto = dto.adjuntos?.[0];
    const isCv = dto.categoria === 'CV';
    const rawDto = dto as unknown as Record<string, unknown>;
    const creadoRaw = dto.creado_en || (rawDto['creadoEn'] as string) || '';

    const respObj = typeof dto.responsable === 'object' && dto.responsable !== null ? dto.responsable : null;
    const responsableNombre = respObj
      ? respObj.displayName || `${respObj.name ?? ''} ${respObj.surname ?? ''}`.trim() || respObj.email || 'Sin asignar'
      : (typeof dto.responsable === 'string' && dto.responsable.trim() ? dto.responsable : 'Sin asignar');
    const responsableId = respObj ? respObj.id : null;

    return {
      id: `SOL-${dto.correoId ?? dto.id}`,
      backendId: dto.id,
      correoId: dto.correoId,
      sitio: dto.sitio,
      nombre: dto.nombre,
      email: dto.correo,
      telefono: dto.telefono ?? undefined,
      canal: 'Formulario Web',
      categoria: dto.categoria,
      cliente: clasificacion,
      tipo: dto.asunto || dto.tipo || 'Consulta Web',
      responsable: responsableNombre,
      responsableId,
      remitente: dto.sitio === '3d3' ? '3dtres.net' : 'jpl-asociados.com',
      fechaRecepcion: this.formatLocalDate(creadoRaw),
      slaHorasRestantes: dto.slaHorasRestantes,
      slaLimiteDias: dto.limiteDias,
      estado: dto.estado,
      intranetNotificada: dto.intranetNotificada,
      atendidoEn: dto.atendidoEn ?? null,
      correoEnviado: dto.correo_enviado,
      errorEnvio: dto.error_envio ?? null,
      datosExtra: dto.datos_extra ?? null,
      adjuntos: dto.adjuntos ?? [],
      mensaje: dto.mensaje || (dto as { extracto?: string }).extracto || '',
      autoRespuesta: '',
      cv: isCv
        ? {
            archivo: firstAdjunto?.nombre_original ?? 'Sin adjunto',
            profesion: dto.datos_extra?.puesto ?? 'Postulante',
            experiencia: '',
            disponibilidad: '',
            pdfUrl: firstAdjunto ? this.getAdjuntoUrl(firstAdjunto.id) : undefined,
          }
        : null,
      historialPrevio: (dto.historial ?? []).map((h) => ({
        fecha: this.formatLocalDate(h.creadoEn),
        detalle: h.detalle,
        remitente: h.usuario,
        tipo: h.tipo,
      })),
    };
  }

  private formatLocalDate(isoUtc: string): string {
    if (!isoUtc) return '';
    const d = new Date(isoUtc);
    if (Number.isNaN(d.getTime())) return isoUtc;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  calcularKpis(lista: Solicitud[]): SolicitudesKpi {
    const pendientes = lista.filter(
      (s) => s.estado === 'Nuevo' || s.estado === 'En revisión'
    );
    return {
      total: lista.length,
      clientes: lista.filter((s) => s.categoria === 'CLIENTE').length,
      formacion: lista.filter((s) => s.categoria === 'FORMACION').length,
      cv: lista.filter((s) => s.categoria === 'CV').length,
      alertasPlazo: pendientes.filter((s) => (s.slaHorasRestantes ?? 999) <= 8).length,
    };
  }

  patchSolicitud(
    backendId: number | string,
    payload: {
      estado?: EstadoSolicitud;
      responsableId?: number | null;
      categoria?: string;
      clasificacion?: string;
      intranetNotificada?: boolean;
    }
  ): Observable<Solicitud> {
    return this.http
      .patch<{ data?: SolicitudDto } | SolicitudDto>(`${this.baseUrl}/${backendId}`, payload)
      .pipe(
        map((res) => {
          const dto = (res && 'data' in res && res.data ? res.data : res) as SolicitudDto;
          return this.mapSolicitudFromApi(dto);
        }),
        tap((updatedSol) => {
          const next = this.getSnapshot().map((s) =>
            s.backendId === updatedSol.backendId || s.id === updatedSol.id ? updatedSol : s
          );
          this.solicitudesSubject.next(next);
        })
      );
  }

  updateEstado(sol: Solicitud, estado: EstadoSolicitud): Observable<Solicitud> {
    if (!sol.backendId) {
      const updated = this.getSnapshot().map((s) =>
        s.id === sol.id ? { ...s, estado } : s
      );
      this.solicitudesSubject.next(updated);
      return of({ ...sol, estado });
    }
    return this.patchSolicitud(sol.backendId, { estado });
  }

  updateResponsable(sol: Solicitud, responsableId: number | null): Observable<Solicitud> {
    if (!sol.backendId) {
      return of(sol);
    }
    return this.patchSolicitud(sol.backendId, { responsableId });
  }

  registrarRespuesta(id: string, texto: string, remitente: string): void {
    const hoy = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const updated = this.getSnapshot().map((s) => {
      if (s.id !== id) return s;
      return {
        ...s,
        estado: 'Respondido' as EstadoSolicitud,
        historialPrevio: [
          {
            fecha: hoy,
            detalle: `Respuesta enviada desde ${remitente}: "${texto}"`,
            remitente,
          },
          ...s.historialPrevio,
        ],
      };
    });
    this.solicitudesSubject.next(updated);
  }
}
