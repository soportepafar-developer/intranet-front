import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';

import { EstadoSolicitud, Solicitud } from '../../../models/solicitud';
import { SolicitudesService } from '../../../services/solicitudes/solicitudes.service';
import { UserService } from '../../../services/user/userService';
import { ToastService } from '../../../services/toast/toast.service';
import { getInitials, getSlaBadgeInfo, SlaBadgeInfo } from '../utils/sla.utils';

@Component({
  selector: 'app-solicitud-detalle-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatSelectModule,
    MatFormFieldModule,
  ],
  templateUrl: './solicitud-detalle-dialog.html',
  styleUrl: './solicitud-detalle-dialog.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class SolicitudDetalleDialog implements OnInit, OnDestroy {
  solicitud: Solicitud;
  estadoSeleccionado: EstadoSolicitud;
  responsableSeleccionadoId: number | null;

  adjuntoSafeUrl: SafeResourceUrl | null = null;
  adjuntoIsPdf = false;
  adjuntoIsImage = false;
  isLoadingAdjunto = false;
  private adjuntoBlobUrl: string | null = null;

  readonly estados: EstadoSolicitud[] = [
    'Nuevo',
    'En revisión',
    'Respondido',
  ];

  responsablesLista: { id: number; label: string }[] = [];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { solicitud: Solicitud },
    private dialogRef: MatDialogRef<SolicitudDetalleDialog>,
    private solicitudesService: SolicitudesService,
    private userService: UserService,
    private sanitizer: DomSanitizer,
    private toast: ToastService
  ) {
    this.solicitud = structuredClone(data.solicitud);
    this.estadoSeleccionado = this.solicitud.estado;
    this.responsableSeleccionadoId = this.solicitud.responsableId ?? null;
  }

  ngOnInit(): void {
    this.cargarResponsables();
    if (this.solicitud.backendId) {
      this.solicitudesService.cargarDetalle(this.solicitud.backendId).subscribe((detalle) => {
        if (detalle) {
          this.solicitud = detalle;
          this.estadoSeleccionado = detalle.estado;
          this.responsableSeleccionadoId = detalle.responsableId ?? null;
        }
        this.cargarPreviewAdjunto();
      });
    } else {
      this.cargarPreviewAdjunto();
    }
  }

  private cargarResponsables(): void {
    this.userService.getUsers(1, 200).subscribe({
      next: (res: any) => {
        const rows = Array.isArray(res) ? res : (res?.data ?? []);
        this.responsablesLista = rows
          .filter((u: any) => u && u.id)
          .map((u: any) => ({
            id: Number(u.id),
            label: `${u.name || u.nombre || ''} ${u.surname || u.apellido || ''}`.trim() || u.email,
          }));
      },
      error: () => {
        this.responsablesLista = [];
      },
    });
  }

  ngOnDestroy(): void {
    if (this.adjuntoBlobUrl) {
      URL.revokeObjectURL(this.adjuntoBlobUrl);
    }
  }

  private cargarPreviewAdjunto(): void {
    const adjunto = this.solicitud.adjuntos?.[0];
    if (!adjunto || this.adjuntoBlobUrl) return;

    this.isLoadingAdjunto = true;
    const mime = (adjunto.mime || '').toLowerCase();
    this.adjuntoIsPdf = mime.includes('pdf');
    this.adjuntoIsImage = mime.startsWith('image/');

    this.solicitudesService.descargarAdjuntoBlob(adjunto.id).subscribe({
      next: (blob) => {
        this.adjuntoBlobUrl = URL.createObjectURL(blob);
        this.adjuntoSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.adjuntoBlobUrl);
        this.isLoadingAdjunto = false;
      },
      error: () => {
        this.isLoadingAdjunto = false;
      },
    });
  }

  descargarAdjunto(): void {
    const adjunto = this.solicitud.adjuntos?.[0];
    if (!adjunto) return;

    const triggerDownload = (url: string) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = adjunto.nombre_original || 'adjunto';
      a.click();
    };

    if (this.adjuntoBlobUrl) {
      triggerDownload(this.adjuntoBlobUrl);
      return;
    }

    this.solicitudesService.descargarAdjuntoBlob(adjunto.id).subscribe({
      next: (blob) => {
        this.adjuntoBlobUrl = URL.createObjectURL(blob);
        triggerDownload(this.adjuntoBlobUrl);
      },
      error: () => {
        this.toast.error('No se pudo descargar el adjunto.');
      },
    });
  }

  get sla(): SlaBadgeInfo {
    return getSlaBadgeInfo({
      ...this.solicitud,
      estado: this.estadoSeleccionado,
    });
  }

  get initials(): string {
    return getInitials(this.solicitud.nombre);
  }

  get tituloModal(): string {
    if (this.solicitud.categoria === 'CV') return 'Ficha de Postulante y CV';
    if (this.solicitud.categoria === 'FORMACION') {
      return 'Ficha de Formación';
    }
    return 'Ficha CRM · Cliente / Lead';
  }

  get linkedinSeguro(): string | null {
    const raw = this.solicitud.datosExtra?.linkedin;
    if (!raw || typeof raw !== 'string') return null;
    try {
      const url = new URL(raw);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
    } catch {
      return null;
    }
  }

  get tieneAdjunto(): boolean {
    return (this.solicitud.adjuntos?.length ?? 0) > 0;
  }

  copiarCorreo(): void {
    navigator.clipboard?.writeText(this.solicitud.email);
    this.toast.info(`Correo copiado: ${this.solicitud.email}`);
  }

  onResponsableChange(nuevoResponsableId: number | null): void {
    const previo = this.solicitud.responsableId ?? null;
    this.responsableSeleccionadoId = nuevoResponsableId;
    this.solicitudesService.updateResponsable(this.solicitud, nuevoResponsableId).subscribe({
      next: (updated) => {
        this.solicitud = updated;
        this.responsableSeleccionadoId = updated.responsableId ?? null;
        this.toast.success(
          updated.responsableId ? `Asignado a ${updated.responsable}` : 'Responsable desasignado'
        );
      },
      error: (err) => {
        this.responsableSeleccionadoId = previo;
        const msg = err?.status === 403
          ? 'No tienes permisos para asignar responsable.'
          : 'No se pudo actualizar el responsable.';
        this.toast.error(msg);
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
