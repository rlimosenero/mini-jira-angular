import { Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PRIORITY_META, POINT_OPTIONS } from '../shared/models';
import { TicketStoreService } from './ticket-store.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-new-ticket-modal',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
<div class="fixed inset-0 z-30 flex items-center justify-center" (click)="cancel.emit()">
  <div class="absolute inset-0" style="background: rgba(28,35,51,0.4)"></div>
  <div class="relative w-full max-w-lg mx-4 rounded-xl bg-white shadow-xl p-6" (click)="$event.stopPropagation()">

    <div class="flex items-center justify-between mb-5">
      <h2 class="mj-mono text-sm font-semibold tracking-wide">NEW TICKET</h2>
      <button (click)="cancel.emit()"><app-icon name="x" [size]="18" style="color: var(--mj-ink-soft)" /></button>
    </div>

    <!-- Title -->
    <div class="mb-4">
      <label class="mj-mono text-[11px] font-semibold tracking-wide block mb-1" style="color: var(--mj-ink-soft)">
        TITLE <span style="color: var(--mj-red)">*</span>
      </label>
      <input
        autofocus
        [(ngModel)]="form.title"
        placeholder="Ticket title"
        class="mj-sans w-full text-sm px-3 py-2 rounded-md outline-none border"
        style="background: var(--mj-bg); border-color: var(--mj-line)"
      />
    </div>

    <!-- Description -->
    <div class="mb-4">
      <label class="mj-mono text-[11px] font-semibold tracking-wide block mb-1" style="color: var(--mj-ink-soft)">
        DESCRIPTION <span style="color: var(--mj-red)">*</span>
      </label>
      <textarea
        [(ngModel)]="form.description"
        placeholder="Describe the ticket…"
        rows="3"
        class="mj-sans w-full text-sm px-3 py-2 rounded-md outline-none resize-none border"
        style="background: var(--mj-bg); border-color: var(--mj-line)"
      ></textarea>
    </div>

    <!-- Definition of Done -->
    <div class="mb-4">
      <label class="mj-mono text-[11px] font-semibold tracking-wide block mb-1" style="color: var(--mj-ink-soft)">
        DEFINITION OF DONE <span style="color: var(--mj-red)">*</span>
      </label>
      <textarea
        [(ngModel)]="form.definitionOfDone"
        placeholder="What must be true for this ticket to be done…"
        rows="2"
        class="mj-sans w-full text-sm px-3 py-2 rounded-md outline-none resize-none border"
        style="background: var(--mj-bg); border-color: var(--mj-line)"
      ></textarea>
    </div>

    <!-- Priority + Points -->
    <div class="grid grid-cols-2 gap-3 mb-4">
      <div>
        <label class="mj-mono text-[11px] font-semibold tracking-wide block mb-1" style="color: var(--mj-ink-soft)">
          PRIORITY <span style="color: var(--mj-red)">*</span>
        </label>
        <select
          [(ngModel)]="form.priority"
          class="mj-sans w-full text-sm px-3 py-2 rounded-md outline-none border"
          style="background: var(--mj-bg); border-color: var(--mj-line)"
        >
          <option value="">— Select —</option>
          @for (k of priorityKeys; track k) {
            <option [value]="k">{{ priorityMeta[k].label }}</option>
          }
        </select>
      </div>
      <div>
        <label class="mj-mono text-[11px] font-semibold tracking-wide block mb-1" style="color: var(--mj-ink-soft)">
          STORY POINTS <span style="color: var(--mj-red)">*</span>
        </label>
        <select
          [(ngModel)]="form.storyPoints"
          class="mj-sans w-full text-sm px-3 py-2 rounded-md outline-none border"
          style="background: var(--mj-bg); border-color: var(--mj-line)"
        >
          <option value="">— Select —</option>
          @for (p of pointOptions; track p) {
            <option [value]="p">{{ p }}</option>
          }
        </select>
      </div>
    </div>

    <!-- Week -->
    <div class="mb-5">
      <label class="mj-mono text-[11px] font-semibold tracking-wide block mb-1" style="color: var(--mj-ink-soft)">
        WEEK <span style="color: var(--mj-red)">*</span>
      </label>
      <select
        [(ngModel)]="form.weekId"
        class="mj-sans w-full text-sm px-3 py-2 rounded-md outline-none border"
        style="background: var(--mj-bg); border-color: var(--mj-line)"
      >
        <option value="">— Select week —</option>
        @for (m of store.months(); track m.id) {
          @if (!m.closed) {
            <optgroup [label]="m.label">
              @for (w of store.weeksForMonth(m.id); track w.id) {
                @if (!w.closed) {
                  <option [value]="w.id">Week {{ w.weekNum }} ({{ w.startDate }} – {{ w.endDate }})</option>
                }
              }
            </optgroup>
          }
        }
      </select>
    </div>

    <!-- Validation message -->
    @if (submitAttempted && !isValid()) {
      <p class="mj-sans text-xs mb-3" style="color: var(--mj-red)">
        Please fill in all required fields (marked with *).
      </p>
    }

    <!-- Actions -->
    <div class="flex justify-end gap-3">
      <button
        (click)="cancel.emit()"
        class="mj-sans text-sm px-4 py-2 rounded-md border"
        style="border-color: var(--mj-line); color: var(--mj-ink-soft)"
      >Cancel</button>
      <button
        (click)="submit()"
        class="mj-sans text-sm font-semibold px-4 py-2 rounded-md text-white"
        style="background: var(--mj-blue)"
      >Create Ticket</button>
    </div>
  </div>
</div>
  `,
})
export class NewTicketModalComponent {
  store       = inject(TicketStoreService);
  projectId   = input.required<string>();
  sprints     = input.required<{ id: string; name: string }[]>();

  cancel      = output<void>();
  created     = output<void>();

  priorityMeta = PRIORITY_META;
  priorityKeys = Object.keys(PRIORITY_META) as (keyof typeof PRIORITY_META)[];
  pointOptions = POINT_OPTIONS;

  form = {
    title:           '',
    description:     '',
    definitionOfDone: '',
    priority:        '',
    storyPoints:     '' as number | string,
    sprintId:        '',
    weekId:          '',
  };

  submitAttempted = false;

  isValid(): boolean {
    return !!(
      this.form.title.trim() &&
      this.form.description.trim() &&
      this.form.definitionOfDone.trim() &&
      this.form.priority &&
      this.form.storyPoints !== '' &&
      this.form.weekId
    );
  }

  submit(): void {
    this.submitAttempted = true;
    if (!this.isValid()) return;

    this.store.addTicket(
      this.projectId(),
      'backlog',
      this.form.title,
      null,
      null,
      this.form.description,
      this.form.definitionOfDone,
      this.form.priority as any,
      Number(this.form.storyPoints),
      this.form.weekId || null,
    );
    this.created.emit();
  }
}
