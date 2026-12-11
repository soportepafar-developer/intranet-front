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

@Injectable({
  providedIn: 'root',
})
export class SolicitudesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/solicitudes`;

  private readonly solicitudesSubject = new BehaviorSubject<Solicitud[]>([]);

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
