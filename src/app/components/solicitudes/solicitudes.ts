import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription, interval } from 'rxjs';

import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';

import { CustomDropdown } from '../shared/custom-dropdown/custom-dropdown';
import { SolicitudDetalleDialog } from './solicitud-detalle-dialog/solicitud-detalle-dialog';
import { SolicitudesService } from '../../services/solicitudes/solicitudes.service';
import { ToastService } from '../../services/toast/toast.service';
import { EstadoSolicitud, Solicitud, SolicitudesKpi } from '../../models/solicitud';
import {
  getInitials,
  getSlaBadgeInfo,
  SlaBadgeInfo,
} from './utils/sla.utils';
import { downloadXlsxWorkbook, ExcelSheet } from './utils/xlsx.utils';

@Component({
  selector: 'app-solicitudes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatTabsModule,
    MatPaginatorModule,
    MatTooltipModule,
    MatDialogModule,
    MatMenuModule,
    CustomDropdown,
  ],
  templateUrl: './solicitudes.html',
  styleUrl: './solicitudes.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class Solicitudes implements OnInit, OnDestroy {
  private sub?: Subscription;
  private refreshSub?: Subscription;

  allSolicitudes: Solicitud[] = [];
  kpis: SolicitudesKpi = {
    total: 0,
    clientes: 0,
    formacion: 0,
    cv: 0,
    alertasPlazo: 0,
  };

  // Filtros y orden
  searchTerm = '';
  clienteClasificacionFilter = '';
  canalFilter = '';
  estadoFilter = '';
  plazoFilter = '';
  activeTabIndex = 0;
  refreshing = false;
  sortColumn: 'id' | 'sla' | 'estado' = 'id';
  sortDirection: 'asc' | 'desc' = 'desc';

  // Paginación por pestaña
  readonly pageSizeOptions = [10, 25, 50];
  clientesPageSize = 10;
  clientesPageIndex = 0;
  formacionPageSize = 10;
  formacionPageIndex = 0;
  cvPageSize = 10;
  cvPageIndex = 0;

  readonly clasificacionOptions = [
    { label: 'Lead / Prospecto', value: 'Lead / Prospecto' },
    { label: 'Cliente Existente', value: 'Cliente Existente' },
  ];

  readonly estadoFilterOptions = [
    { label: 'Nuevo', value: 'Nuevo' },
    { label: 'En revisión', value: 'En revisión' },
    { label: 'Respondido', value: 'Respondido' },
  ];

  readonly plazoFilterOptions = [
    { label: 'Vencidas / Alerta', value: 'vencidas' },
    { label: 'Sin asignar', value: 'sin_asignar' },
  ];

  readonly canalOptions = [
    { label: 'Formulario Web', value: 'Formulario Web' },
    { label: 'Instagram', value: 'Instagram' },
    { label: 'LinkedIn', value: 'LinkedIn' },
    { label: 'Correo Info', value: 'Correo Info' },
  ];

  constructor(
    private solicitudesService: SolicitudesService,
    private toast: ToastService,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.sub = this.solicitudesService.getSolicitudes$().subscribe((data) => {
      this.allSolicitudes = data;
      this.kpis = this.solicitudesService.calcularKpis(data);
    });
    this.solicitudesService.cargarDesdeApi().subscribe();
    this.refreshSub = interval(60000).subscribe(() => {
      this.solicitudesService.cargarDesdeApi().subscribe();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.refreshSub?.unsubscribe();
  }

  get hasActiveFilters(): boolean {
    return Boolean(
      this.searchTerm.trim() ||
        this.clienteClasificacionFilter ||
        this.canalFilter ||
        this.estadoFilter ||
        this.plazoFilter
    );
  }

  limpiarFiltros(): void {
    this.searchTerm = '';
    this.clienteClasificacionFilter = '';
    this.canalFilter = '';
    this.estadoFilter = '';
    this.plazoFilter = '';
    this.onSearchChange();
  }

  recargarBandeja(): void {
    if (this.refreshing) return;
    this.refreshing = true;
    this.solicitudesService.cargarDesdeApi().subscribe({
      next: () => {
        this.refreshing = false;
        this.toast.success('Bandeja actualizada.');
      },
      error: () => {
        this.refreshing = false;
        this.toast.error('No se pudo actualizar la bandeja.');
      },
    });
  }

  toggleSort(col: 'id' | 'sla' | 'estado'): void {
    if (this.sortColumn === col) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = col;
      this.sortDirection = col === 'sla' ? 'asc' : 'desc';
    }
    this.onSearchChange();
  }

  private filtrarYOrdenar(
    categoria: Solicitud['categoria'],
    extraPredicate?: (s: Solicitud) => boolean
  ): Solicitud[] {
    const base = this.filtrarPorTexto(
      this.allSolicitudes.filter((s) => s.categoria === categoria)
    ).filter((s) => {
      if (this.estadoFilter && s.estado !== this.estadoFilter) return false;
      if (this.plazoFilter === 'vencidas') {
        const nivel = this.getSla(s).nivel;
        if (nivel !== 'rojo' && nivel !== 'amarillo') return false;
      }
      if (this.plazoFilter === 'sin_asignar' && s.responsable !== 'Sin asignar') {
        return false;
      }
      return extraPredicate ? extraPredicate(s) : true;
    });

    const factor = this.sortDirection === 'asc' ? 1 : -1;
    return [...base].sort((a, b) => {
      if (this.sortColumn === 'sla') {
        const ha = a.slaHorasRestantes ?? Number.MAX_SAFE_INTEGER;
        const hb = b.slaHorasRestantes ?? Number.MAX_SAFE_INTEGER;
        return (ha - hb) * factor;
      }
      if (this.sortColumn === 'estado') {
        return a.estado.localeCompare(b.estado, 'es') * factor;
      }
      const na = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
      const nb = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
      return (na - nb) * factor;
    });
  }

  get clientesFiltrados(): Solicitud[] {
    return this.filtrarYOrdenar(
      'CLIENTE',
      (s) =>
        (!this.clienteClasificacionFilter ||
          s.cliente === this.clienteClasificacionFilter) &&
        (!this.canalFilter || s.canal === this.canalFilter)
    );
  }

  get clientesPaginados(): Solicitud[] {
    const start = this.clientesPageIndex * this.clientesPageSize;
    return this.clientesFiltrados.slice(start, start + this.clientesPageSize);
  }

  get formacionFiltrada(): Solicitud[] {
    return this.filtrarYOrdenar('FORMACION');
  }

  get formacionPaginada(): Solicitud[] {
    const start = this.formacionPageIndex * this.formacionPageSize;
    return this.formacionFiltrada.slice(start, start + this.formacionPageSize);
  }

  get cvFiltrados(): Solicitud[] {
    return this.filtrarYOrdenar('CV');
  }

  get cvPaginados(): Solicitud[] {
    const start = this.cvPageIndex * this.cvPageSize;
    return this.cvFiltrados.slice(start, start + this.cvPageSize);
  }

  onClientesPageChange(event: PageEvent): void {
    this.clientesPageIndex = event.pageIndex;
    this.clientesPageSize = event.pageSize;
  }

  onFormacionPageChange(event: PageEvent): void {
    this.formacionPageIndex = event.pageIndex;
    this.formacionPageSize = event.pageSize;
  }

  onCvPageChange(event: PageEvent): void {
    this.cvPageIndex = event.pageIndex;
    this.cvPageSize = event.pageSize;
  }

  onSearchChange(): void {
    this.clientesPageIndex = 0;
    this.formacionPageIndex = 0;
    this.cvPageIndex = 0;
  }

  private filtrarPorTexto(lista: Solicitud[]): Solicitud[] {
    const q = this.searchTerm.toLowerCase().trim();
    if (!q) return lista;
    return lista.filter(
      (s) =>
        s.nombre.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.empresa?.toLowerCase().includes(q) ?? false)
    );
  }

  getSla(sol: Solicitud): SlaBadgeInfo {
    return getSlaBadgeInfo(sol);
  }

  getInitials(nombre: string): string {
    return getInitials(nombre);
  }

  formatTipoAsunto(tipo: string): string {
    if (!tipo) return 'General';
    const map: Record<string, string> = {
      productos_servicios: 'Productos / Servicios',
      pedido: 'Pedido',
      cotizacion: 'Cotización',
      soporte: 'Soporte',
    };
    const key = tipo.trim().toLowerCase();
    if (map[key]) return map[key];
    return tipo
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  formatFechaCorta(fecha: string): string {
    if (!fecha) return '';
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  }

  getEstadoClass(estado: EstadoSolicitud): string {
    if (estado === 'Nuevo') return 'estado-nuevo';
    if (estado === 'En revisión') return 'estado-revision';
    return 'estado-respondido';
  }

  exportarExcel(): void {
    const headers = [
      'ID',
      'Nombre',
      'Correo',
      'Teléfono',
      'Clasificación',
      'Tipo / Asunto',
      'Responsable',
      'Plazo (días)',
      'Horas Restantes',
      'Estado',
      'Fecha Recepción',
    ];

    const toRows = (lista: Solicitud[]) =>
      lista.map((s) => [
        s.id,
        s.nombre,
        s.email,
        s.telefono ?? '',
        s.cliente,
        s.tipo,
        s.responsable,
        s.slaLimiteDias,
        s.slaHorasRestantes ?? '',
        s.estado,
        s.fechaRecepcion,
      ]);

    const sheets: ExcelSheet[] = [
      { name: 'Clientes (Lead)', headers, rows: toRows(this.clientesFiltrados) },
      { name: 'Formación', headers, rows: toRows(this.formacionFiltrada) },
      { name: 'Postulaciones CV', headers, rows: toRows(this.cvFiltrados) },
    ];

    const total = sheets.reduce((sum, sh) => sum + sh.rows.length, 0);
    if (total === 0) {
      this.toast.warning('No hay registros para exportar.');
      return;
    }

    downloadXlsxWorkbook(sheets, 'solicitudes_intranet.xlsx');
    this.toast.success('Exportado solicitudes_intranet.xlsx (3 hojas)');
  }

  readonly estados: EstadoSolicitud[] = [
    'Nuevo',
    'En revisión',
    'Respondido',
  ];

  abrirDetalle(sol: Solicitud): void {
    this.dialog.open(SolicitudDetalleDialog, {
      width: '680px',
      maxWidth: '95vw',
      panelClass: 'solicitud-dialog-panel',
      data: { solicitud: sol },
    });
  }

  cambiarEstado(sol: Solicitud, nuevoEstado: EstadoSolicitud): void {
    if (sol.estado === nuevoEstado) return;
    this.solicitudesService.updateEstado(sol, nuevoEstado).subscribe({
      next: () => {
        this.toast.success(`${sol.id}: estado actualizado a "${nuevoEstado}"`);
      },
      error: (err) => {
        const msg = err?.status === 403
          ? 'No tienes permisos para actualizar esta solicitud.'
          : 'No se pudo actualizar el estado en el servidor.';
        this.toast.error(msg);
      },
    });
  }
}
