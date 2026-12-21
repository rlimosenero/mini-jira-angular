import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { COLUMNS, PRIORITY_META, POINT_OPTIONS, TicketComment, TicketHistory } from '../shared/models';
import { TicketStoreService } from './ticket-store.service';
import { AuthService } from '../core/auth.service';
import { TicketApiService } from '../core/ticket-api.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-ticket-detail',
  standalone: true,
  imports: [FormsModule, IconComponent, DatePipe],
  templateUrl: './ticket-detail.component.html',
})
export class TicketDetailComponent {
  store = inject(TicketStoreService);
  auth  = inject(AuthService);
  api   = inject(TicketApiService);

  ticketId = input<string | null>(null);
  close    = output<void>();

  columns      = COLUMNS;
  priorityMeta = PRIORITY_META;
  priorityKeys = Object.keys(PRIORITY_META) as (keyof typeof PRIORITY_META)[];
  pointOptions = POINT_OPTIONS;

  draftTicketId = signal<string | null>(null);
  draftTitle          = signal('');
  draftDescription    = signal('');
  draftDod            = signal('');
  dodDirty            = computed(() => (this.ticket()?.definitionOfDone ?? '') !== this.draftDod());
  newComment          = signal('');
  commentsLoading = signal(false);
  historyLoading  = signal(false);
  history         = signal<TicketHistory[]>([]);
  linkedMembersOpen = signal(false);

  // ─── Confirm dialog ──────────────────────────────────────────────────────────
  confirmMessage  = signal<string | null>(null);
  confirmAction   = signal<(() => void) | null>(null);

  requestConfirm(message: string, action: () => void): void {
    this.confirmMessage.set(message);
    this.confirmAction.set(action);
  }

  confirmYes(): void {
    this.confirmAction()?.();
    this.confirmMessage.set(null);
    this.confirmAction.set(null);
  }

  confirmNo(): void {
    this.confirmMessage.set(null);
    this.confirmAction.set(null);
  }

  ticket = computed(() => {
    const id = this.ticketId();
    return id ? this.store.tickets().find((t) => t.id === id) ?? null : null;
  });

  titleDirty = computed(() => this.ticket()?.title !== this.draftTitle());
  descriptionDirty = computed(() => this.ticket()?.description !== this.draftDescription());

  sprintsForTicket = computed(() => {
    const t = this.ticket();
    return t ? this.store.sprints().filter((s) => s.projectId === t.projectId) : [];
  });

  parentTicketOptions = computed(() => {
    const t = this.ticket();
    if (!t) return [];

    return this.store.tickets()
      .filter((candidate) => candidate.projectId === t.projectId && candidate.id !== t.id)
      .sort((a, b) => a.num - b.num);
  });

  parentTicket = computed(() => {
    const t = this.ticket();
    if (!t || !t.parentTicketId) return null;
    return this.store.tickets().find((candidate) => candidate.id === t.parentTicketId) ?? null;
  });

  childTickets = computed(() => {
    const t = this.ticket();
    if (!t) return [];

    return this.store.tickets()
      .filter((candidate) => candidate.parentTicketId === t.id)
      .sort((a, b) => a.num - b.num);
  });

  isParent = computed(() => this.childTickets().length > 0);

  computedPct = computed(() => {
    const children = this.childTickets();
    if (children.length === 0) return this.ticket()?.percentComplete ?? 0;
    const sum = children.reduce((acc, t) => acc + (t.percentComplete ?? 0), 0);
    return Math.round(sum / children.length);
  });

  linkedMembers = computed(() => {
    const t = this.ticket();
    if (!t) return [];
    return this.store.membersForTicket(t.id);
  });

  isLinkedMember(resourceId: string): boolean {
    const t = this.ticket();
    if (!t) return false;
    return this.store.ticketMembersForTicket(t.id).some((member) => member.resourceId === resourceId);
  }

  toggleMember(resourceId: string): void {
    const t = this.ticket();
    if (!t) return;
    this.store.toggleTicketMember(t.id, resourceId);
  }

  comments = computed<TicketComment[]>(() => {
    const id = this.ticketId();
    return id ? this.store.commentsFor(id) : [];
  });

  constructor() {
    // Whenever the panel opens for a different ticket, set local edit drafts.
    effect(() => {
      const t = this.ticket();
      if (!t) {
        this.draftTicketId.set(null);
        this.draftTitle.set('');
        this.draftDescription.set('');
        return;
      }

      if (this.draftTicketId() !== t.id) {
        this.draftTicketId.set(t.id);
        this.draftTitle.set(t.title);
        this.draftDescription.set(t.description);
        this.draftDod.set(t.definitionOfDone ?? '');
        this.newComment.set('');
      }
    });

    // Whenever the panel opens for a different ticket, fetch its comments and history.
    effect(() => {
      const id = this.ticketId();
      if (!id) return;

      this.commentsLoading.set(true);
      void this.store.loadComments(id).finally(() => this.commentsLoading.set(false));

      void this.refreshHistory(id);
    });
  }

  refreshHistory(id?: string): Promise<void> {
    const ticketId = id ?? this.ticketId();
    if (!ticketId) return Promise.resolve();
    this.historyLoading.set(true);
    return this.api.getTicketHistory(ticketId)
      .then((h) => this.history.set(h))
      .catch(() => this.history.set([]))
      .finally(() => this.historyLoading.set(false));
  }

  saveTitle(): void {
    const t = this.ticket();
    if (!t) return;

    const title = this.draftTitle().trim();
    if (!title) {
      this.draftTitle.set(t.title);
      return;
    }

    if (title !== t.title) this.store.updateTicket(t.id, { title });
    this.draftTitle.set(title);
  }

  saveDescription(): void {
    const t = this.ticket();
    if (!t) return;
    const description = this.draftDescription();
    if (description !== t.description) this.store.updateTicket(t.id, { description });
  }

  changeStatus(status: string): void {
    const t = this.ticket();
    if (!t) return;
    if (status === 'done') {
      if (!t.sprintId && !t.weekId) {
        this.confirmMessage.set('A Week must be assigned before marking this ticket as Done.');
        this.confirmAction.set(null);
        return;
      }
      this.requestConfirm(
        `Mark "${t.title}" as Done? This will record the completion timestamp.`,
        () => {
          this.store.updateTicket(t.id, { status: 'done' });
          setTimeout(() => void this.refreshHistory(), 600);
        }
      );
      return;
    }
    this.store.updateTicket(t.id, { status: status as any });
    setTimeout(() => void this.refreshHistory(), 600);
  }

  saveDod(): void {
    const t = this.ticket();
    if (!t) return;
    const definitionOfDone = this.draftDod();
    if (definitionOfDone !== (t.definitionOfDone ?? '')) {
      this.store.updateTicket(t.id, { definitionOfDone });
    }
  }

  updatePercentComplete(value: string | number): void {
    const t = this.ticket();
    if (!t || this.isParent()) return;
    const pct = Math.min(100, Math.max(0, Number(value) || 0));
    this.store.updateTicket(t.id, { percentComplete: pct });
  }

  updateStoryPoints(value: string | number | null): void {
    const t = this.ticket();
    if (!t) return;
    this.store.updateTicket(t.id, { storyPoints: value ? Number(value) : null });
  }

  deleteAndClose(): void {
    const t = this.ticket();
    if (!t) return;
    this.requestConfirm(
      `Permanently delete "${t.title}"? This cannot be undone.`,
      () => {
        this.store.deleteTicket(t.id);
        this.close.emit();
      }
    );
  }

  submitComment(): void {
    const t = this.ticket();
    if (!t) return;

    this.store.addComment(t.id, this.newComment());
    this.newComment.set('');
  }

  /**
  * Format an ISO datetime string into a short, readable date + time.
  * e.g. '2026-07-07T14:23:00' → 'Jul 7, 2026, 2:23 PM'
  */
  formatDate(iso: string): string {
    // The API returns local PH time without a timezone suffix.
    // Parse as-is so JavaScript treats it as local time (no UTC conversion).
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day:   'numeric',
      year:  'numeric',
      hour:  'numeric',
      minute: '2-digit',
    });
  }
}
