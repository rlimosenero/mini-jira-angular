import { Component, input, output } from '@angular/core';
import { Ticket, Resource, Sprint, PRIORITY_META } from '../shared/models';
import { colorFor, initials } from '../shared/utils';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-ticket-card',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './ticket-card.component.html',
  styles: [`:host { display: block; }`],
})
export class TicketCardComponent {
  ticket       = input.required<Ticket>();
  resource     = input<Resource | undefined>(undefined);
  sprint       = input<Sprint | undefined>(undefined);
  projectLabel = input<string | undefined>(undefined);
  ticketKey    = input.required<string>();
  childTotal   = input<number>(0);
  childDone    = input<number>(0);

  open = output<string>();

  priorityLabel(): string { return PRIORITY_META[this.ticket().priority].label; }
  priorityColor(): string { return PRIORITY_META[this.ticket().priority].color; }
  avatarColor(): string   { return colorFor(this.resource()?.name); }
  avatarInitials(): string { return initials(this.resource()?.name); }

  percentComplete(): number {
    const total = this.childTotal();
    if (total === 0) return 0;
    return Math.round((this.childDone() / total) * 100);
  }

  formatUpdated(): string {
    const iso = this.ticket().updatedAt ?? this.ticket().createdAt;
    if (!iso) return '';
    const hasZone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(iso);
    return new Date(hasZone ? iso : `${iso}Z`).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit',
    });
  }
}
