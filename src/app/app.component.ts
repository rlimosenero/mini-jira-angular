import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TicketStoreService } from './board/ticket-store.service';
import { AuthService } from './core/auth.service';
import { BoardComponent } from './board/board.component';
import { TicketDetailComponent } from './board/ticket-detail.component';
import { TeamPanelComponent } from './team/team-panel.component';
import { VelocityPanelComponent } from './velocity/velocity-panel.component';
import { LoginComponent } from './login/login.component';
import { IconComponent } from './shared/icon.component';
import { RegisterComponent } from './login/register.component';
import { ExportPanelComponent } from './export/export-panel.component';
import { ProjectSummaryComponent } from './project-summary/project-summary.component';
import { UserManagementComponent } from './admin/user-management.component';
import { ChangePasswordComponent } from './shared/change-password.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, BoardComponent, TicketDetailComponent, TeamPanelComponent, VelocityPanelComponent, LoginComponent, IconComponent, RegisterComponent, ExportPanelComponent, ProjectSummaryComponent, UserManagementComponent, ChangePasswordComponent],
  templateUrl: './app.component.html',
  styles: [`:host { display: block; }`],
})
export class AppComponent {
  store = inject(TicketStoreService);
  auth  = inject(AuthService);

  showRegister      = signal(false);
  activeProjectId   = signal<string>('all');
  activeSprintId    = signal<string>('all');
  activeResourceId  = signal<string | null>(null);
  loginError        = signal<string | null>(null);
  loginLoading      = signal(false);
  query             = signal('');
  activeTicketId    = signal<string | null>(null);
  showTeamPanel          = signal(false);
  showVelocityPanel      = signal(false);
  showExportPanel        = signal(false);
  showProjectSummary     = signal(false);
  showUserManagement     = signal(false);
  showChangePassword     = signal(false);
  showProjectForm   = signal(false);
  newProjectName    = '';

  // ─── Pending dropdown values (before Filter is clicked) ───────────────────
  pendingProjectId  = signal<string>('all');
  pendingStatus     = signal<string>('all');   // all | pending | in-progress | done
  pendingResourceId = signal<string>('all');   // 'all' or resource id
  pendingSprintId   = signal<string>('all');

  // ─── Developer resource resolution ────────────────────────────────────────
  /**
   * For a DEVELOPER: find the Resource whose name matches their username
   * (case-insensitive). This is the "self" resource used to lock the board.
   */
  developerResource = computed(() => {
    if (!this.auth.isDeveloper()) return null;
    const username = this.auth.currentUser()?.username?.toLowerCase() ?? '';
    return this.store.resources().find(
      (r) => (r.displayName ?? r.username ?? '').toLowerCase() === username
    ) ?? null;
  });

  /**
   * The resource ID actually applied to board filtering:
   * - DEVELOPER → always their own resource id (locked)
   * - ADMIN / PM → whatever chip they clicked (or null = all)
   */
  effectiveResourceId = computed<string | null>(() => {
    if (this.auth.isDeveloper()) {
      return this.developerResource()?.id ?? null;
    }
    return this.activeResourceId();
  });

  // ─── Project visibility ────────────────────────────────────────────────────
  /**
   * DEVELOPER: only projects they have at least one ticket in.
   * ADMIN/PM + resource chip selected: only projects that resource is involved in.
   * ADMIN/PM + no chip: all projects.
   */
  visibleProjects = computed(() => {
    const all        = this.store.projects();
    const resourceId = this.effectiveResourceId();
    if (!resourceId) return all;

    const linkedTicketIds = new Set(this.store.ticketIdsForResource(resourceId));
    const involved = new Set([
      // Projects where this resource is the assignee on a ticket
      ...this.store.tickets()
        .filter((t) => t.resourceId === resourceId)
        .map((t) => t.projectId),
      // Projects where this resource is linked as a ticket member
      ...this.store.tickets()
        .filter((t) => linkedTicketIds.has(t.id))
        .map((t) => t.projectId),
      // Projects where this resource is explicitly a project member
      ...this.store.projectIdsForResource(resourceId),
    ]);
    return all.filter((p) => involved.has(p.id));
  });

  // ─── Board ticket filter ───────────────────────────────────────────────────
  activeWeek = signal<string>('all');

  filteredTickets = computed(() => {
    const projectId  = this.activeProjectId();
    const sprintId   = this.activeSprintId();
    const resourceId = this.effectiveResourceId();
    const q          = this.query().trim().toLowerCase();
    const status     = this.pendingStatus();
    const activeWeekId = this.activeWeek();

    // Week filter by real week id
    const weekFilterId = activeWeekId !== 'all' ? activeWeekId : null;

    // Build set of project IDs that match the status filter (applied only after Filter button)
    const statusProjectIds = status !== 'all'
      ? new Set(this.store.projects().filter((p) => this.projectStatus(p.id) === status.toUpperCase()).map((p) => p.id))
      : null;

    return this.store.tickets().filter((t) => {
      if (projectId !== 'all' && t.projectId !== projectId) return false;
      if (statusProjectIds && !statusProjectIds.has(t.projectId)) return false;
      if (sprintId === 'none' && t.sprintId)                 return false;
      if (sprintId !== 'all' && sprintId !== 'none' && t.sprintId !== sprintId) return false;
      if (weekFilterId && t.weekId !== weekFilterId) return false;

      if (resourceId) {
        const projectMemberships = new Set(this.store.projectIdsForResource(resourceId));
        const ticketMemberships = new Set(this.store.ticketIdsForResource(resourceId));
        const isRelated =
          projectMemberships.has(t.projectId) ||
          ticketMemberships.has(t.id) ||
          t.resourceId === resourceId;

        if (!isRelated) return false;
      }

      if (!q) return true;
      const res = this.store.resourceById(t.resourceId);
      const ticketMembers = this.store.membersForTicket(t.id).map((member) => member.displayName ?? member.username ?? '').join(' ');
      return (
        t.title.toLowerCase().includes(q) ||
        this.store.ticketKey(t).toLowerCase().includes(q) ||
        (res?.displayName ?? res?.username ?? '').toLowerCase().includes(q) ||
        ticketMembers.toLowerCase().includes(q)
      );
    });
  });

  projectSprints = computed(() => this.store.visibleSprints(this.activeProjectId()));

  /** All sprints annotated with their project key for the dropdown. */
  sprintsForDropdown = computed(() => {
    const sprints  = this.store.visibleSprints('all');
    const projects = this.store.projects();
    const keyMap   = new Map(projects.map((p) => [p.id, p.key]));
    return sprints.map((s) => ({
      ...s,
      label: `${keyMap.get(s.projectId) ?? '?'} · ${s.name}`,
    }));
  });

  /**
   * Week 1–5 filter options for the current month.
   * Each week is { label, sprintIds } where sprintIds are sprints whose
   * startDate falls within that week's date range.
   */
  /**
   * Week filter options — derived from real Week records in the store.
   * Shows open weeks first, then closed ones for history.
   */
  weekFilterOptions = computed(() => {
    return this.store.weeks()
      .slice()
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .map((w) => {
        const month = this.store.months().find((m) => m.id === w.monthId);
        return {
          id: w.id,
          label: `${month?.label ?? w.monthId} · Week ${w.weekNum}`,
          closed: w.closed,
        };
      });
  });

  pendingWeekId = signal<string>('all');

  /** Computed project status based on its tickets. */
  projectStatus(projectId: string): 'PENDING' | 'IN-PROGRESS' | 'DONE' | 'EMPTY' {
    const tickets = this.store.tickets().filter((t) => t.projectId === projectId);
    if (tickets.length === 0) return 'EMPTY';
    const allDone  = tickets.every((t) => t.status === 'done');
    const allBacklog = tickets.every((t) => t.status === 'backlog');
    if (allDone)    return 'DONE';
    if (allBacklog) return 'PENDING';
    return 'IN-PROGRESS';
  }

  // ─── Actions ───────────────────────────────────────────────────────────────
  selectProject(id: string): void {
    this.activeProjectId.set(id);
    this.activeSprintId.set('all');
  }

  selectResource(id: string | null): void {
    this.activeResourceId.set(id);
    this.activeSprintId.set('all');
    if (!id) {
      this.activeProjectId.set('all');
      return;
    }
    const visible = this.visibleProjects();
    this.activeProjectId.set(visible.length === 1 ? visible[0].id : 'all');
  }

  /** Apply the pending dropdown values to the active filter signals. */
  applyFilter(): void {
    const resourceId = this.pendingResourceId() === 'all' ? null : this.pendingResourceId();
    this.activeResourceId.set(resourceId);
    this.activeSprintId.set(this.pendingSprintId());
    this.activeWeek.set(this.pendingWeekId());

    // Project: narrow by pending project + status filter
    const pid = this.pendingProjectId();
    const status = this.pendingStatus();

    if (pid !== 'all') {
      this.activeProjectId.set(pid);
    } else if (status !== 'all') {
      // Status filter: pick first matching project or stay on 'all'
      this.activeProjectId.set('all');
    } else {
      this.activeProjectId.set('all');
    }
  }

  /** Projects visible in the dropdown — filtered by pending status selection. */
  statusFilteredProjects = computed(() => {
    const all    = this.store.projects();
    const status = this.pendingStatus();
    if (status === 'all') return all;
    return all.filter((p) => this.projectStatus(p.id) === status.toUpperCase());
  });

  addProject(): void {
    const p = this.store.addProject(this.newProjectName);
    if (p) {
      this.activeProjectId.set(p.id);
      this.newProjectName = '';
      this.showProjectForm.set(false);
    }
  }

  async handleRegister(payload: { username: string; password: string }): Promise<void> {
    const success = await this.auth.register(payload.username, payload.password);
    if (!success) this.loginError.set('Registration failed');
  }

  async handleLogin(payload: { username: string; password: string }): Promise<void> {
    this.loginLoading.set(true);
    this.loginError.set(null);
    const success = await this.auth.login(payload.username, payload.password);
    this.loginLoading.set(false);
    if (!success) this.loginError.set('Invalid username or password.');
  }
}
