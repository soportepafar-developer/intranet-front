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

  // Filtros
  searchTerm = '';
  clienteClasificacionFilter = '';
  canalFilter = '';
  activeTabIndex = 0;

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

  get clientesFiltrados(): Solicitud[] {
    return this.filtrarPorTexto(
      this.allSolicitudes.filter((s) => s.categoria === 'CLIENTE')
    ).filter(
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
    return this.filtrarPorTexto(
      this.allSolicitudes.filter((s) => s.categoria === 'FORMACION')
    );
  }

  get formacionPaginada(): Solicitud[] {
    const start = this.formacionPageIndex * this.formacionPageSize;
    return this.formacionFiltrada.slice(start, start + this.formacionPageSize);
  }

  get cvFiltrados(): Solicitud[] {
    return this.filtrarPorTexto(
      this.allSolicitudes.filter((s) => s.categoria === 'CV')
    );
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
