import { Injectable, inject } from '@angular/core';
import { Month, Project, ProjectMember, Resource, Sprint, Ticket, TicketComment, TicketHistory, TicketMember, User, Week } from '../shared/models';
import { AuthResponse } from '../shared/models';
import { AppConfigService } from './app-config.service';

@Injectable({ providedIn: 'root' })
export class TicketApiService {
  private readonly appConfig = inject(AppConfigService);

  /**
   * Core request wrapper. Throws on non-2xx responses so callers can catch uniformly.
   * Handles 204 No Content (Spring Boot DELETE/PATCH with no body) gracefully.
   */
  private async request<T>(
    input: string | URL,
    init: RequestInit = {}
  ): Promise<T> {
    const token = localStorage.getItem('jwt');
    const baseUrl = this.appConfig.apiBaseUrl.replace(/\/$/, '');
    const url = typeof input === 'string'
      ? `${baseUrl}${input.startsWith('/') ? input : `/${input}`}`
      : input;

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...init,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    return text ? JSON.parse(text) : (undefined as T);
  }

  // ─── Auth ────────────────────────────────────────────────────────────────────
  async register(
    username: string,
    password: string
  ): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  async login(
    username: string,
    password: string
  ): Promise<AuthResponse> {
    return this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  // ─── Projects ────────────────────────────────────────────────────────────────
  getProjects(): Promise<Project[]> {
    return this.request<Project[]>('/projects');
  }

  addProject(project: Omit<Project, 'id'>): Promise<Project> {
    return this.request<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(project),
    });
  }

  deleteProject(id: string): Promise<void> {
    return this.request<void>(`/projects/${id}`, { method: 'DELETE' });
  }

  // ─── Resources ───────────────────────────────────────────────────────────────
  getResources(): Promise<Resource[]> {
    return this.request<Resource[]>('/resources');
  }

  addResource(resource: Omit<Resource, 'id'>): Promise<Resource> {
    return this.request<Resource>('/resources', {
      method: 'POST',
      body: JSON.stringify(resource),
    });
  }

  deleteResource(id: string): Promise<void> {
    return this.request<void>(`/resources/${id}`, { method: 'DELETE' });
  }

  // ─── Sprints ─────────────────────────────────────────────────────────────────
  getSprints(): Promise<Sprint[]> {
    return this.request<Sprint[]>('/sprints');
  }

  addSprint(sprint: Omit<Sprint, 'id'>): Promise<Sprint> {
    return this.request<Sprint>('/sprints', {
      method: 'POST',
      body: JSON.stringify(sprint),
    });
  }

  updateSprint(id: string, sprint: Sprint): Promise<Sprint> {
    return this.request<Sprint>(`/sprints/${id}`, {
      method: 'PUT',
      body: JSON.stringify(sprint),
    });
  }

  deleteSprint(id: string): Promise<void> {
    return this.request<void>(`/sprints/${id}`, { method: 'DELETE' });
  }

  // ─── Tickets ─────────────────────────────────────────────────────────────────
  getTickets(): Promise<Ticket[]> {
    return this.request<Ticket[]>('/tickets');
  }

  addTicket(ticket: Omit<Ticket, 'id'>): Promise<Ticket> {
    return this.request<Ticket>('/tickets', {
      method: 'POST',
      body: JSON.stringify(ticket),
    });
  }

  updateTicket(id: string, patch: Partial<Ticket>): Promise<Ticket> {
    return this.request<Ticket>(`/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  deleteTicket(id: string): Promise<void> {
    return this.request<void>(`/tickets/${id}`, { method: 'DELETE' });
  }

  // ─── Project Members ─────────────────────────────────────────────────────────
  getAllProjectMembers(): Promise<ProjectMember[]> {
    return this.request<ProjectMember[]>(`/projects/members/all`);
  }

  getProjectMembers(projectId: string): Promise<ProjectMember[]> {
    return this.request<ProjectMember[]>(`/projects/${projectId}/members`);
  }

  addProjectMember(projectId: string, resourceId: string): Promise<ProjectMember> {
    return this.request<ProjectMember>(`/projects/${projectId}/members/${resourceId}`, {
      method: 'POST',
    });
  }

  deleteProjectMember(projectId: string, resourceId: string): Promise<void> {
    return this.request<void>(`/projects/${projectId}/members/${resourceId}`, {
      method: 'DELETE',
    });
  }

  // ─── Ticket Members ──────────────────────────────────────────────────────────
  getAllTicketMembers(): Promise<TicketMember[]> {
    return this.request<TicketMember[]>(`/tickets/members`);
  }

  getTicketMembers(ticketId: string): Promise<TicketMember[]> {
    return this.request<TicketMember[]>(`/tickets/${ticketId}/members`);
  }

  addTicketMember(ticketId: string, resourceId: string): Promise<TicketMember> {
    return this.request<TicketMember>(`/tickets/${ticketId}/members/${resourceId}`, {
      method: 'POST',
    });
  }

  deleteTicketMember(ticketId: string, resourceId: string): Promise<void> {
    return this.request<void>(`/tickets/${ticketId}/members/${resourceId}`, {
      method: 'DELETE',
    });
  }

  // ─── Users (Admin management) ────────────────────────────────────────────────
  getUsers(): Promise<User[]> {
    return this.request<User[]>('/users');
  }

  patchUser(id: string, updates: { displayName?: string; role?: string }): Promise<User> {
    return this.request<User>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  createUser(payload: { username: string; password: string; displayName?: string; role?: string }): Promise<User> {
    return this.request<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  deleteUser(id: string): Promise<void> {
    return this.request<void>(`/users/${id}`, { method: 'DELETE' });
  }

  changePassword(username: string, oldPassword: string, newPassword: string): Promise<void> {
    return this.request<void>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ username, oldPassword, newPassword }),
    });
  }

  adminResetPassword(userId: string, newPassword: string): Promise<void> {
    return this.request<void>(`/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  }

  // ─── Months & Weeks ──────────────────────────────────────────────────────────
  getMonths(): Promise<Month[]> {
    return this.request<Month[]>('/months');
  }

  getWeeksForMonth(monthId: string): Promise<Week[]> {
    return this.request<Week[]>(`/months/${monthId}/weeks`);
  }

  openMonth(year: number, month: number): Promise<Month> {
    return this.request<Month>('/months', {
      method: 'POST',
      body: JSON.stringify({ year, month }),
    });
  }

  closeMonth(monthId: string): Promise<void> {
    return this.request<void>(`/months/${monthId}/close`, { method: 'PATCH' });
  }

  closeWeek(monthId: string, weekId: string): Promise<void> {
    return this.request<void>(`/months/${monthId}/weeks/${weekId}/close`, { method: 'PATCH' });
  }

  // ─── Ticket History ──────────────────────────────────────────────────────────
  getTicketHistory(ticketId: string): Promise<TicketHistory[]> {
    return this.request<TicketHistory[]>(`/tickets/${ticketId}/history`);
  }

  // ─── Ticket Comments ────────────────────────────────────────────────────────
  getTicketComments(ticketId: string): Promise<TicketComment[]> {
    return this.request<TicketComment[]>(`/tickets/${ticketId}/comments`);
  }

  addTicketComment(
    ticketId: string,
    comment: Omit<TicketComment, 'id' | 'ticketId'>
  ): Promise<TicketComment> {
    const payload: Record<string, unknown> = {
      author: (comment as any).author,
      body: (comment as any).body,
    };
    if ((comment as any).createdAt) payload.createdAt = (comment as any).createdAt;

    return this.request<TicketComment>(`/tickets/${ticketId}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
}