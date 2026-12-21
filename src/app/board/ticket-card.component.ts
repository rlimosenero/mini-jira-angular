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
  childAvgPct  = input<number>(0); // average percentComplete of children (for parent tickets)

  open = output<string>();

  priorityLabel(): string { return PRIORITY_META[this.ticket().priority].label; }
  priorityColor(): string { return PRIORITY_META[this.ticket().priority].color; }
  avatarColor(): string   { return colorFor(this.resource()?.displayName); }
  avatarInitials(): string { return initials(this.resource()?.displayName); }

  percentComplete(): number {
    if (this.childTotal() > 0) {
      // Parent ticket — use average of children's percentComplete
      return this.childAvgPct();
    }
    // Child or standalone — use manual field
    return this.ticket().percentComplete ?? 0;
  }

  formatUpdated(): string {
    const iso = this.ticket().updatedAt ?? this.ticket().createdAt;
    if (!iso) return '';
    // Parse as-is — backend stores local PH time without timezone suffix
    return new Date(iso).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit',
    });
  }
}
