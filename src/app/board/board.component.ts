import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { COLUMNS, Status, Ticket } from '../shared/models';
import { TicketStoreService } from './ticket-store.service';
import { AuthService } from '../core/auth.service';
import { TicketCardComponent } from './ticket-card.component';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [FormsModule, DragDropModule, TicketCardComponent, IconComponent],
  templateUrl: './board.component.html',
})
export class BoardComponent {
  store = inject(TicketStoreService);
  auth  = inject(AuthService);

  tickets = input.required<Ticket[]>();
  showProjectLabel = input<boolean>(false);
  activeProjectId = input.required<string>();
  activeSprintId = input<string>('all');
  activeResourceId = input<string | null>(null);

  openTicket = output<string>();

  columns = COLUMNS;
  columnIds = COLUMNS.map((c) => c.id);

  quickAddCol = signal<Status | null>(null);
  quickAddText = '';

  colTickets(status: Status): Ticket[] {
    return this.tickets().filter((t) => t.status === status);
  }

  onDrop(event: CdkDragDrop<Ticket[]>, status: Status): void {
    if (!this.auth.canCreateTicket()) return;
    const ticket = event.item.data as Ticket;
    if (ticket.status !== status) {
      this.store.moveTicket(ticket.id, status);
    }
  }

  submitQuickAdd(status: Status): void {
    if (this.activeProjectId() === 'all') return;

    const projectId = this.activeProjectId();
    if (!projectId) return;
    const sprint = this.activeSprintId();
    const sprintId = sprint === 'all' || sprint === 'none' ? null : sprint;
    this.store.addTicket(projectId, status, this.quickAddText, sprintId, this.activeResourceId());
    this.quickAddText = '';
    this.quickAddCol.set(null);
  }

  cancelQuickAdd(): void {
    this.quickAddText = '';
    this.quickAddCol.set(null);
  }
}
