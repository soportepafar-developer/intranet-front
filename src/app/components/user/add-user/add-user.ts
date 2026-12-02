import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { UserService } from '../../../services/user/userService';
import { AuthService } from '../../../services/auth/authService';
import { UserRole } from '../../../models/user';
import { ToastService } from '../../../services/toast/toast.service';

@Component({
  selector: 'app-add-user',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './add-user.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './add-user.css'
})
export class AddUser implements OnInit {
  userData = {
    nombre: '',
    apellido: '',
    email: '',
    role: 'regular' as UserRole,
    baseRole: 'regular' as 'superadmin' | 'admin' | 'regular',
    hasLogistics: false,
    hasSolicitudes: false,
    cargo: 'Usuario',
    estado: 'Activo' as 'Activo' | 'Inactivo',
    nuevaPassword: '',
    confirmarPassword: ''
  };
  isSuperAdmin: boolean = false;
  isAdmin: boolean = false;
  modoEdicion: boolean = false;
  userId: number | null = null;
  tituloPagina: string = 'Nuevo Usuario';
  targetUserRole: string = '';
  showPassword: boolean = false;
  showConfirmPassword: boolean = false;

  public showSuccessModal: boolean = false;

  constructor(
    private userService: UserService,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private toast: ToastService
  ) {}

  ngOnInit(): void {
    this.isSuperAdmin = this.authService.isSuperAdmin();
    this.isAdmin = this.authService.isAdmin();
    
    // Si no es administrador, redirigir al tablero (Seguridad básica de ruta)
    if (!this.isAdmin) {
      console.warn('Acceso denegado: Se requieren permisos de administrador.');
      this.router.navigate(['/board']);
      return;
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.modoEdicion = true;
      this.tituloPagina = 'Editar Usuario';
      this.userId = +id;
      this.cargarUsuario(this.userId);
    } else {
      this.modoEdicion = false;
      this.tituloPagina = 'Nuevo Usuario';
    }
  }

  cargarUsuario(id: number): void {
    this.userService.getUserById(id).subscribe(
      (user: any) => {
        const rolesArray = Array.isArray(user.roles) ? user.roles : (typeof user.roles === 'string' ? [user.roles] : (typeof user.role === 'string' ? [user.role] : []));
        const isTargetSuperAdmin = rolesArray.includes('ROLE_SUPER_ADMIN') || rolesArray.includes('SUPER_ADMIN');
        const isTargetAdmin = rolesArray.includes('ROLE_ADMIN') || rolesArray.includes('ADMIN');
        const isTargetLogistics = rolesArray.includes('ROLE_LOGISTICS') || rolesArray.includes('LOGISTICS');
        const isTargetSolicitudes = rolesArray.includes('ROLE_SOLICITUDES') || rolesArray.includes('SOLICITUDES');
        const rawRole = isTargetSuperAdmin
          ? 'ROLE_SUPER_ADMIN'
          : isTargetAdmin
            ? 'ROLE_ADMIN'
            : isTargetLogistics
              ? 'ROLE_LOGISTICS'
              : isTargetSolicitudes
                ? 'ROLE_SOLICITUDES'
                : 'ROLE_USER';

        this.targetUserRole = rawRole;

        // Si es admin normal, no puede editar a un super admin o a otro admin
        if (this.isAdmin && !this.isSuperAdmin) {
          if (isTargetSuperAdmin || isTargetAdmin) {
            this.toast.warning('No tienes permisos para editar a este usuario (Nivel superior o igual).');
            this.router.navigate(['/user/users']);
            return;
          }
        }

        const baseRole: 'superadmin' | 'admin' | 'regular' = isTargetSuperAdmin
          ? 'superadmin'
          : isTargetAdmin
            ? 'admin'
            : 'regular';

        this.userData = {
          nombre: user.name || user.nombre || '',
          apellido: user.surname || user.apellido || '',
          email: user.email || '',
          role: isTargetSuperAdmin
            ? 'superadmin'
            : isTargetAdmin
              ? 'admin'
              : isTargetLogistics
                ? 'logistics'
                : isTargetSolicitudes
                  ? 'solicitudes'
                  : 'regular',
          baseRole,
          hasLogistics: baseRole === 'regular' ? isTargetLogistics : false,
          hasSolicitudes: baseRole === 'regular' ? isTargetSolicitudes : false,
          cargo: 'Usuario',
          estado: (user.isActive === true || user.active === true || user.enabled === true || user.isActive === 1) ? 'Activo' : 'Inactivo',
          nuevaPassword: '',
          confirmarPassword: ''
        };


      },
      (error) => {
        console.error('Error al cargar el usuario', error);
        this.router.navigate(['/user/users']);
      }
    );
  }

  onSubmit(): void {
    let roles: string[] = [];
    if (this.userData.baseRole === 'superadmin') {
      roles = ['ROLE_SUPER_ADMIN'];
    } else if (this.userData.baseRole === 'admin') {
      roles = ['ROLE_ADMIN'];
    } else {
      if (this.userData.hasLogistics) roles.push('ROLE_LOGISTICS');
      if (this.userData.hasSolicitudes) roles.push('ROLE_SOLICITUDES');
      if (roles.length === 0) roles = ['ROLE_USER'];
    }

    const apiData: any = {
      email: this.userData.email,
      name: this.userData.nombre,
      surname: this.userData.apellido,
      roles,
    };

    if (!this.modoEdicion) {
      apiData.role = roles[0]; // Compatibilidad con el endpoint de registro
    }

    // Validar contraseñas si se ingresó algo
    if (this.userData.nuevaPassword || !this.modoEdicion) {
      if (this.userData.nuevaPassword.length < 6 && (this.userData.nuevaPassword || !this.modoEdicion)) {
        this.toast.warning('La contraseña debe tener al menos 6 caracteres');
        return;
      }
      if (this.userData.nuevaPassword !== this.userData.confirmarPassword) {
        this.toast.warning('Las contraseñas no coinciden');
        return;
      }
    }

    // Si se escribió una nueva contraseña, forzamos el cambio al iniciar sesión
    if (this.userData.nuevaPassword) {
      apiData.password = this.userData.nuevaPassword;
      apiData.mustChangePassword = true;
    }

    if (this.modoEdicion && this.userId) {
      this.userService.updateUser(this.userId, apiData).subscribe({
        next: () => {
          this.showSuccessModal = true;
        },
        error: (error) => {
          console.error('Error actualizando usuario', error);
          this.toast.error(error?.error?.message || 'Error al actualizar el usuario en el servidor.');
        },
      });
    } else {
      // Al crear, siempre forzamos cambio si se puso una contraseña o usamos la temporal
      apiData.password = this.userData.nuevaPassword || 'TemporaryPassword123!';
      apiData.mustChangePassword = true;

      this.authService.register(apiData).subscribe({
        next: () => {
          this.showSuccessModal = true;
        },
        error: (error) => {
          console.error('Error creando usuario', error);
          this.toast.error(error?.error?.message || 'Error al crear el usuario en el servidor.');
        },
      });
    }
  }

  onCloseSuccess() {
    this.showSuccessModal = false;
    this.router.navigate(['/user/users']);
  }

  togglePasswordVisibility(field: 'new' | 'confirm') {
    if (field === 'new') {
      this.showPassword = !this.showPassword;
    } else {
      this.showConfirmPassword = !this.showConfirmPassword;
    }
  }
}
