import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { COLUMNS, Status, Ticket } from '../shared/models';
import { TicketStoreService } from './ticket-store.service';
import { AuthService } from '../core/auth.service';
import { TicketCardComponent } from './ticket-card.component';
import { NewTicketModalComponent } from './new-ticket-modal.component';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [FormsModule, DragDropModule, TicketCardComponent, NewTicketModalComponent, IconComponent],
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

  showNewTicketModal = signal(false);

  sprintsForProject = computed(() =>
    this.store.sprints().filter((s) => s.projectId === this.activeProjectId())
  );

  colTickets(status: Status): Ticket[] {
    return this.tickets().filter((t) => t.status === status);
  }

  childTotal(ticketId: string): number {
    return this.store.tickets().filter((t) => t.parentTicketId === ticketId).length;
  }

  childAvgPct(ticketId: string): number {
    const children = this.store.tickets().filter((t) => t.parentTicketId === ticketId);
    if (children.length === 0) return 0;
    const sum = children.reduce((acc, t) => acc + (t.percentComplete ?? 0), 0);
    return Math.round(sum / children.length);
  }

  onDrop(event: CdkDragDrop<Ticket[]>, status: Status): void {
    if (!this.auth.canCreateTicket()) return;
    const ticket = event.item.data as Ticket;
    if (ticket.status !== status) {
      this.store.moveTicket(ticket.id, status);
    }
  }

}
