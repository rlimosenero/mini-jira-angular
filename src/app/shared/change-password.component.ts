import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TicketApiService } from '../core/ticket-api.service';
import { AuthService } from '../core/auth.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [FormsModule, IconComponent],
  templateUrl: './change-password.component.html',
})
export class ChangePasswordComponent {
  private api  = inject(TicketApiService);
  private auth = inject(AuthService);

  close   = output<void>();
  success = output<void>();

  oldPassword = '';
  newPassword = '';
  confirm     = '';

  saving = signal(false);
  error  = signal<string | null>(null);
  done   = signal(false);

  get username(): string {
    return this.auth.currentUser()?.username ?? '';
  }

  async submit() {
    this.error.set(null);

    if (!this.oldPassword || !this.newPassword) {
      this.error.set('All fields are required.');
      return;
    }
    if (this.newPassword.length < 2) {
      this.error.set('New password must be at least 2 characters.');
      return;
    }
    if (this.newPassword !== this.confirm) {
      this.error.set('New passwords do not match.');
      return;
    }
    if (this.oldPassword === this.newPassword) {
      this.error.set('New password must be different from the current one.');
      return;
    }

    this.saving.set(true);
    try {
      await this.api.changePassword(this.username, this.oldPassword, this.newPassword);
      this.done.set(true);
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg.includes('401') || msg.includes('Unauthorized')) {
        this.error.set('Current password is incorrect.');
      } else {
        this.error.set('Failed to change password. Please try again.');
      }
    } finally {
      this.saving.set(false);
    }
  }
}
