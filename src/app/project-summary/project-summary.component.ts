import { Component, computed, inject, output } from '@angular/core';
import { TicketStoreService } from '../board/ticket-store.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-project-summary',
  standalone: true,
  imports: [IconComponent],
  template: `
<div class="fixed inset-0 z-20 flex justify-end" (click)="close()">
  <div class="flex-1" style="background: rgba(28,35,51,0.25)"></div>
  <div
    class="w-full sm:w-[640px] h-full overflow-y-auto bg-white border-l"
    style="border-color: var(--mj-line)"
    (click)="$event.stopPropagation()"
  >
    <!-- Header -->
    <div class="flex items-center justify-between px-6 py-5 border-b" style="border-color: var(--mj-line)">
      <h2 class="mj-mono text-sm font-semibold tracking-wide">PROJECT SUMMARY</h2>
      <button (click)="close()">
        <app-icon name="x" [size]="18" style="color: var(--mj-ink-soft)" />
      </button>
    </div>

    <div class="px-6 py-5 space-y-6">
      @for (p of summaries(); track p.id) {
        <div class="rounded-xl border p-5" style="border-color: var(--mj-line); background: var(--mj-card)">

          <!-- Project name + status badge -->
          <div class="flex items-center justify-between mb-3">
            <div>
              <span class="mj-mono text-xs font-semibold" style="color: var(--mj-ink-soft)">{{ p.key }}</span>
              <h3 class="mj-sans text-base font-semibold leading-tight">{{ p.name }}</h3>
            </div>
            <span
              class="mj-mono text-[11px] font-semibold px-2.5 py-1 rounded-full"
              [style.background]="statusBg(p.status)"
              [style.color]="statusColor(p.status)"
            >{{ p.status }}</span>
          </div>

          <!-- Progress bar -->
          <div class="mb-3">
            <div class="flex items-center justify-between mb-1">
              <span class="mj-sans text-xs" style="color: var(--mj-ink-soft)">Progress</span>
              <span class="mj-mono text-xs font-semibold">{{ p.percent }}% complete</span>
            </div>
            <div class="w-full h-2 rounded-full" style="background: var(--mj-line)">
              <div
                class="h-2 rounded-full"
                [style.width]="p.percent + '%'"
                [style.background]="p.percent === 100 ? 'var(--mj-green)' : 'var(--mj-blue)'"
              ></div>
            </div>
            <p class="mj-sans text-xs mt-1" style="color: var(--mj-ink-soft)">
              {{ p.doneTasks }} of {{ p.totalTasks }} tasks done
            </p>
          </div>

          <!-- Members breakdown -->
          @if (p.members.length > 0) {
            <div>
              <p class="mj-mono text-[11px] font-semibold tracking-wide mb-2" style="color: var(--mj-ink-soft)">MEMBERS</p>
              <div class="space-y-1.5">
                @for (m of p.members; track m.name) {
                  <div class="flex items-center gap-3">
                    <span class="mj-sans text-sm w-32 truncate font-medium">{{ m.name }}</span>
                    <div class="flex items-center gap-2 flex-wrap">
                      @if (m.inProgress > 0) {
                        <span class="mj-mono text-[10px] px-2 py-0.5 rounded-full" style="background: #EFF6FF; color: var(--mj-blue)">
                          In-Progress ({{ m.inProgress }})
                        </span>
                      }
                      @if (m.review > 0) {
                        <span class="mj-mono text-[10px] px-2 py-0.5 rounded-full" style="background: #FFF7ED; color: #C2410C">
                          Review ({{ m.review }})
                        </span>
                      }
                      @if (m.done > 0) {
                        <span class="mj-mono text-[10px] px-2 py-0.5 rounded-full" style="background: #F0FDF4; color: var(--mj-green)">
                          Done ({{ m.done }})
                        </span>
                      }
                      @if (m.backlog > 0) {
                        <span class="mj-mono text-[10px] px-2 py-0.5 rounded-full" style="background: var(--mj-bg); color: var(--mj-ink-soft)">
                          Backlog ({{ m.backlog }})
                        </span>
                      }
                      @if (m.inProgress === 0 && m.review === 0 && m.done === 0 && m.backlog === 0) {
                        <span class="mj-sans text-xs" style="color: var(--mj-ink-soft)">No assigned tickets</span>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>
          } @else {
            <p class="mj-sans text-xs" style="color: var(--mj-ink-soft)">No members linked to this project.</p>
          }

        </div>
      } @empty {
        <p class="mj-sans text-sm" style="color: var(--mj-ink-soft)">No projects found.</p>
      }
    </div>

  </div>
</div>
  `,
})
export class ProjectSummaryComponent {
  store  = inject(TicketStoreService);
  closed = output<void>();

  close(): void {
    this.closed.emit();
  }

  summaries = computed(() => {
    const projects  = this.store.projects();
    const tickets   = this.store.tickets();
    const resources = this.store.resources();

    return projects.map((p) => {
      const pt = tickets.filter((t) => t.projectId === p.id);
      const totalTasks = pt.length;
      const doneTasks  = pt.filter((t) => t.status === 'done').length;
      const percent    = totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);

      // Project status
      let status: 'PENDING' | 'IN-PROGRESS' | 'DONE' | 'EMPTY';
      if (totalTasks === 0)                            status = 'EMPTY';
      else if (pt.every((t) => t.status === 'done'))   status = 'DONE';
      else if (pt.every((t) => t.status === 'backlog')) status = 'PENDING';
      else                                              status = 'IN-PROGRESS';

      // Member breakdown — by assignee resourceId
      const members = resources
        .map((r) => {
          const rt = pt.filter((t) => t.resourceId === r.id);
          return {
            name:       r.displayName ?? r.username ?? '',
            backlog:    rt.filter((t) => t.status === 'backlog').length,
            inProgress: rt.filter((t) => t.status === 'progress').length,
            review:     rt.filter((t) => t.status === 'review').length,
            done:       rt.filter((t) => t.status === 'done').length,
            total:      rt.length,
          };
        })
        .filter((m) => m.total > 0);

      return { ...p, totalTasks, doneTasks, percent, status, members };
    });
  });

  statusBg(status: string): string {
    switch (status) {
      case 'DONE':        return '#F0FDF4';
      case 'IN-PROGRESS': return '#EFF6FF';
      case 'PENDING':     return '#FAFAFA';
      default:            return 'var(--mj-bg)';
    }
  }

  statusColor(status: string): string {
    switch (status) {
      case 'DONE':        return 'var(--mj-green)';
      case 'IN-PROGRESS': return 'var(--mj-blue)';
      case 'PENDING':     return 'var(--mj-ink-soft)';
      default:            return 'var(--mj-ink-soft)';
    }
  }
}
