import { Component, inject, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TicketApiService } from '../core/ticket-api.service';
import { IconComponent } from '../shared/icon.component';
import { User } from '../shared/models';

const ROLES = ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'VIEWER'] as const;

interface ResetState { newPassword: string; saving: boolean; error: string | null; done: boolean; }

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [FormsModule, IconComponent],
  templateUrl: './user-management.component.html',
})
export class UserManagementComponent implements OnInit {
  private api = inject(TicketApiService);

  close = output<void>();

  users       = signal<User[]>([]);
  loading     = signal(true);
  error       = signal<string | null>(null);
  saving      = signal<string | null>(null); // userId being saved
  resetStates = signal<Record<string, ResetState>>({}); // per-user reset form state

  // ── Create-user form ──────────────────────────────────────────────────────
  showCreateForm = signal(false);
  newUsername    = '';
  newPassword    = '';
  newDisplayName = '';
  newRole        = 'DEVELOPER';
  createError    = signal<string | null>(null);
  creating       = signal(false);

  readonly roles = ROLES;

  async ngOnInit() {
    await this.loadUsers();
  }

  async loadUsers() {
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await this.api.getUsers();
      this.users.set(list.sort((a, b) => a.username.localeCompare(b.username)));
    } catch (e: any) {
      this.error.set('Failed to load users.');
    } finally {
      this.loading.set(false);
    }
  }

  async saveDisplayName(user: User) {
    this.saving.set(user.id);
    try {
      const updated = await this.api.patchUser(user.id, { displayName: user.displayName ?? '' });
      this.users.update(list => list.map(u => u.id === updated.id ? { ...u, displayName: updated.displayName } : u));
    } catch {
      this.error.set('Failed to save display name.');
    } finally {
      this.saving.set(null);
    }
  }

  async saveRole(user: User) {
    this.saving.set(user.id);
    try {
      const updated = await this.api.patchUser(user.id, { role: user.role });
      this.users.update(list => list.map(u => u.id === updated.id ? { ...u, role: updated.role } : u));
    } catch {
      this.error.set('Failed to save role.');
    } finally {
      this.saving.set(null);
    }
  }

  async createUser() {
    const username    = this.newUsername.trim();
    const password    = this.newPassword.trim();
    const displayName = this.newDisplayName.trim();
    if (!username || !password) {
      this.createError.set('Username and password are required.');
      return;
    }
    this.creating.set(true);
    this.createError.set(null);
    try {
      // Register creates the user; then immediately PATCH to set displayName + role
      const created = await this.api.createUser({ username, password, displayName, role: this.newRole });
      if (displayName || this.newRole !== 'VIEWER') {
        await this.api.patchUser(created.id, { displayName, role: this.newRole });
      }
      this.newUsername = '';
      this.newPassword = '';
      this.newDisplayName = '';
      this.newRole = 'DEVELOPER';
      this.showCreateForm.set(false);
      await this.loadUsers();
    } catch (e: any) {
      this.createError.set('Failed to create user. Username may already exist.');
    } finally {
      this.creating.set(false);
    }
  }

  async deleteUser(user: User) {
    if (!confirm(`Delete user "${user.username}"? This cannot be undone.`)) return;
    try {
      await this.api.deleteUser(user.id);
      this.users.update(list => list.filter(u => u.id !== user.id));
    } catch {
      this.error.set('Failed to delete user.');
    }
  }

  // ── Admin reset password ─────────────────────────────────────────────────
  toggleResetForm(userId: string) {
    this.resetStates.update(s => {
      if (s[userId]) {
        const { [userId]: _, ...rest } = s;
        return rest;
      }
      return { ...s, [userId]: { newPassword: '', saving: false, error: null, done: false } };
    });
  }

  setResetPassword(userId: string, value: string) {
    this.resetStates.update(s => ({ ...s, [userId]: { ...s[userId], newPassword: value } }));
  }

  async adminReset(user: User) {
    const state = this.resetStates()[user.id];
    if (!state || !state.newPassword || state.newPassword.length < 2) {
      this.resetStates.update(s => ({ ...s, [user.id]: { ...s[user.id], error: 'Password must be at least 2 characters.' } }));
      return;
    }
    this.resetStates.update(s => ({ ...s, [user.id]: { ...s[user.id], saving: true, error: null } }));
    try {
      await this.api.adminResetPassword(user.id, state.newPassword);
      this.resetStates.update(s => ({ ...s, [user.id]: { ...s[user.id], saving: false, done: true } }));
      setTimeout(() => this.toggleResetForm(user.id), 1500);
    } catch {
      this.resetStates.update(s => ({ ...s, [user.id]: { ...s[user.id], saving: false, error: 'Reset failed.' } }));
    }
  }

  trackById(_: number, u: User) { return u.id; }
}
