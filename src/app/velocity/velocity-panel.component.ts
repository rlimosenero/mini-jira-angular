import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { TicketStoreService } from '../board/ticket-store.service';
import { AuthService } from '../core/auth.service';
import { IconComponent } from '../shared/icon.component';

interface VelocityRow {
  weekId: string;
  monthLabel: string;
  weekNum: number;
  startDate: string;
  endDate: string;
  completed: number;
  committed: number;
}

@Component({
  selector: 'app-velocity-panel',
  standalone: true,
  imports: [FormsModule, IconComponent, DatePipe],
  templateUrl: './velocity-panel.component.html',
})
export class VelocityPanelComponent {
  store = inject(TicketStoreService);
  auth  = inject(AuthService);

  activeProjectId = input.required<string>();
  close = output<void>();

  opening  = signal(false);
  openError = signal<string | null>(null);

  // New month form
  newYear  = new Date().getFullYear();
  newMonth = new Date().getMonth() + 1;

  velocityData = computed<VelocityRow[]>(() => {
    const weeks = this.store.weeks().slice().sort((a, b) => a.startDate.localeCompare(b.startDate));
    return weeks.map((w) => {
      const monthLabel = this.store.months().find((m) => m.id === w.monthId)?.label ?? w.monthId;
      const weekTickets = this.store.tickets().filter((t) => t.weekId === w.id);
      const completed = weekTickets.filter((t) => t.status === 'done').reduce((s, t) => s + (t.storyPoints ?? 0), 0);
      const committed  = weekTickets.reduce((s, t) => s + (t.storyPoints ?? 0), 0);
      return { weekId: w.id, monthLabel, weekNum: w.weekNum, startDate: w.startDate, endDate: w.endDate, completed, committed };
    });
  });

  maxPoints   = computed(() => Math.max(1, ...this.velocityData().map((d) => Math.max(d.committed, d.completed))));
  avgVelocity = computed(() => {
    const data = this.velocityData();
    if (data.length === 0) return 0;
    return Math.round((data.reduce((s, d) => s + d.completed, 0) / data.length) * 10) / 10;
  });

  barHeight(value: number): number { return Math.max(4, (value / this.maxPoints()) * 130); }

  async openMonth(): Promise<void> {
    this.opening.set(true);
    this.openError.set(null);
    try {
      await this.store.openMonth(this.newYear, this.newMonth);
    } catch (e: any) {
      this.openError.set(e?.message?.includes('409') ? 'Month already exists.' : 'Failed to open month.');
    } finally {
      this.opening.set(false);
    }
  }

  async closeMonth(monthId: string): Promise<void> {
    if (!confirm('Close this month? All open weeks will be closed too.')) return;
    await this.store.closeMonth(monthId);
  }

  async closeWeek(monthId: string, weekId: string): Promise<void> {
    if (!confirm('Close this week?')) return;
    await this.store.closeWeek(monthId, weekId);
  }

  // Keep sprint methods for backward compat
  projectSprints = computed(() => this.store.visibleSprints(this.activeProjectId()));
  updateSprintName(id: string, name: string): void  { this.store.updateSprint(id, { name }); }
  updateSprintStart(id: string, startDate: string): void { this.store.updateSprint(id, { startDate }); }
  updateSprintEnd(id: string, endDate: string): void { this.store.updateSprint(id, { endDate }); }
}
