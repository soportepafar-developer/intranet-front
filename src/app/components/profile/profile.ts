import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth/authService';
import { User } from '../../models/user';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, TitleCasePipe, RouterLink],
  templateUrl: './profile.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './profile.css',
})
export class Profile implements OnInit{
  public user: User | null = null;
  public userRoles: string[] = [];
  public tempUser: Partial<User> = {};
  public editSection: 'none' | 'profile' | 'password' = 'none';
  get modoEdicion(): boolean {
    return this.editSection !== 'none';
  }
  public mensajeEstado: string = '';
  public loading: boolean = true;
  public errorCarga: boolean = false;

  public currentPassword = '';
  public newPassword = '';
  public confirmPassword = '';
  public passwordError = '';

  public previewImageUrl: string | ArrayBuffer | null = null; 
  public selectedFile: File | null = null;

  // Visibilidad de contraseñas
  public showCurrentPassword = false;
  public showNewPassword = false;
  public showConfirmPassword = false;

  constructor(private authService: AuthService) { }

  ngOnInit(): void {
    this.cargarDatosUsuario();
  }

  cargarDatosUsuario(): void {
    this.authService.getMe().subscribe(
      (userData: any) => {
        this.userRoles = Array.isArray(userData.roles) ? userData.roles : [];
        this.user = {
          ...userData,
          nombre: userData.name,
          apellido: userData.surname,
          role: (this.userRoles.includes('ROLE_SUPER_ADMIN') || this.userRoles.includes('SUPER_ADMIN')) ? 'superadmin' 
                : (this.userRoles.includes('ROLE_ADMIN') || this.userRoles.includes('ADMIN')) ? 'admin' 
                : (this.userRoles.includes('ROLE_LOGISTICS') || this.userRoles.includes('LOGISTICS')) ? 'logistics'
                : (this.userRoles.includes('ROLE_SOLICITUDES') || this.userRoles.includes('SOLICITUDES')) ? 'solicitudes'
                : 'regular'
        };
        this.tempUser = { ...this.user }; 
        this.previewImageUrl = this.user?.foto || null;
        this.loading = false;
        this.errorCarga = false;
      },
      (error) => {
        console.error('Error al cargar el perfil', error);
        this.loading = false;
        this.errorCarga = true;
      }
    );
  }

  hasAccess(module: 'inventory' | 'solicitudes' | 'users'): boolean {
    const isAdminOrSuper =
      this.user?.role === 'superadmin' ||
      this.user?.role === 'admin' ||
      this.userRoles.includes('ROLE_SUPER_ADMIN') ||
      this.userRoles.includes('SUPER_ADMIN') ||
      this.userRoles.includes('ROLE_ADMIN') ||
      this.userRoles.includes('ADMIN');

    if (module === 'users') {
      return isAdminOrSuper;
    }
    if (module === 'inventory') {
      return (
        isAdminOrSuper ||
        this.user?.role === 'logistics' ||
        this.userRoles.includes('ROLE_LOGISTICS') ||
        this.userRoles.includes('LOGISTICS')
      );
    }
    if (module === 'solicitudes') {
      return (
        isAdminOrSuper ||
        this.user?.role === 'solicitudes' ||
        this.userRoles.includes('ROLE_SOLICITUDES') ||
        this.userRoles.includes('SOLICITUDES')
      );
    }
    return false;
  }

  activarEdicion(section: 'profile' | 'password' = 'profile'): void {
    this.editSection = section;
    this.mensajeEstado = '';
    this.selectedFile = null;
    this.newPassword = '';
    this.confirmPassword = '';
    this.currentPassword = '';
    this.passwordError = '';
  }

  cancelarEdicion(): void {
    this.editSection = 'none';
    this.tempUser = { ...this.user! };
    this.mensajeEstado = '';
    this.previewImageUrl = this.user?.foto || null; 
    this.selectedFile = null;
    this.newPassword = '';
    this.confirmPassword = '';
    this.currentPassword = '';
    this.passwordError = '';
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.selectedFile = input.files[0];
      const reader = new FileReader();

      reader.onload = (e) => {
        this.previewImageUrl = reader.result; 
      };

      reader.readAsDataURL(this.selectedFile);
    } else {
      this.selectedFile = null;
      this.previewImageUrl = this.user?.foto || null; 
    }
  }

  guardarPerfil(): void {
    if (this.user && this.tempUser.nombre && this.tempUser.apellido && this.tempUser.email) {
      const apiData = {
        name: this.tempUser.nombre,
        surname: this.tempUser.apellido,
        email: this.tempUser.email,
        foto: this.selectedFile ? (this.previewImageUrl as string) : this.user.foto
      };

      this.authService.updateProfile(apiData).subscribe({
        next: (updatedUser) => {
          this.user = {
            ...updatedUser,
            nombre: updatedUser.nombre || (updatedUser as any).name,
            apellido: updatedUser.apellido || (updatedUser as any).surname,
            role: this.user?.role || 'regular'
          };
          this.editSection = 'none';
          this.mensajeEstado = 'Perfil actualizado con éxito.';
          this.selectedFile = null;
        },
        error: (err) => {
          console.error('Error al actualizar perfil', err);
          this.mensajeEstado = 'Error al guardar los cambios.';
        }
      });
    } else {
      this.mensajeEstado = 'Por favor, rellena todos los campos.';
    }
  }

  cambiarContrasena(): void {
    this.passwordError = '';
    this.mensajeEstado = '';

    if (!this.currentPassword) {
      this.passwordError = 'Por favor ingrese su contraseña actual.';
      return;
    }

    if (this.newPassword) {
      if (this.newPassword.length < 6) {
        this.passwordError = 'La contraseña debe tener al menos 6 caracteres.';
        return;
      }

      if (this.newPassword !== this.confirmPassword) {
        this.passwordError = 'Las contraseñas no coinciden.';
        return;
      }

      if (this.newPassword === this.currentPassword) {
        this.passwordError = 'La nueva contraseña no puede ser igual a la actual.';
        return;
      }

      // 1. Primero validamos si la contraseña actual es correcta
      this.authService.checkPassword(this.currentPassword).subscribe({
        next: (res) => {
          if (res.match) {
            // 2. Si es correcta, procedemos al cambio
            this.authService.changePassword(this.newPassword, this.currentPassword).subscribe({
              next: () => {
                this.mensajeEstado = 'Contraseña actualizada con éxito.';
                this.newPassword = '';
                this.confirmPassword = '';
                this.currentPassword = '';
                
                const user = this.authService.getUserProfile();
                if (user) {
                  user.mustChangePassword = false;
                  this.authService.updateLocalProfile(user);
                }
              },
              error: (err) => {
                console.error('Error al cambiar contraseña', err);
                this.passwordError = 'Error al intentar actualizar la contraseña.';
              }
            });
          } else {
            this.passwordError = 'La contraseña actual es incorrecta.';
          }
        },
        error: (err) => {
          console.error('Error al validar contraseña', err);
          this.passwordError = 'Error al validar la contraseña actual.';
        }
      });
    } else {
      this.passwordError = 'Por favor ingrese una nueva contraseña.';
    }
  }

  eliminarImagenPerfil(): void {
    this.tempUser.foto = undefined; 
    this.previewImageUrl = null; 
    this.selectedFile = null; 
  }

  togglePasswordVisibility(field: 'current' | 'new' | 'confirm') {
    if (field === 'current') {
      this.showCurrentPassword = !this.showCurrentPassword;
    } else if (field === 'new') {
      this.showNewPassword = !this.showNewPassword;
    } else if (field === 'confirm') {
      this.showConfirmPassword = !this.showConfirmPassword;
    }
  }
}
