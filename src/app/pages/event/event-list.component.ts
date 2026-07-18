import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { EventModel } from '../../models/event.model';
import { RiderModel } from '../../models/rider.model';
import { HorseModel } from '../../models/horse.model';
import { EventService } from '../../services/event.service';
import { RiderService } from '../../services/rider.service';
import { HorseService } from '../../services/horse.service';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-event-list',
  templateUrl: './event-list.component.html',
  styleUrls: ['./event-list.component.css']
})
export class EventListComponent implements OnInit {
  local = LOCAL_TEXT;
  events: EventModel[] = [];
  errorMessage = '';
  selectedEventId: number | null = null;
  showDeleteConfirm = false;
  riders: RiderModel[] = [];
  horses: HorseModel[] = [];

  constructor(
    private eventService: EventService,
    private riderService: RiderService,
    private horseService: HorseService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadEvents();
  }

  async loadEvents(): Promise<void> {
    try {
      this.events = await this.eventService.getEvents();
      if (this.selectedEventId && !this.events.find(item => item.id === this.selectedEventId)) {
        this.selectedEventId = null;
      }
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = this.local.eventLoadError;
      console.error('Load events error', error);
    }
  }

  addNew(): void {
    this.router.navigate(['/event/add']);
  }

  selectEvent(event: EventModel): void {
    if (!event.id) {
      return;
    }
    this.selectedEventId = event.id;
    this.errorMessage = '';
  }

  isSelected(event: EventModel): boolean {
    return Boolean(event.id && event.id === this.selectedEventId);
  }

  get selectedEvent(): EventModel | undefined {
    return this.events.find(item => item.id === this.selectedEventId);
  }

  editEvent(event: EventModel): void {
    if (!event.id) {
      return;
    }
    this.router.navigate(['/event/edit', event.id]);
  }

  openDeleteConfirm(event: EventModel): void {
    if (!event.id) {
      return;
    }
    this.selectedEventId = event.id;
    this.showDeleteConfirm = true;
  }

  cancelDelete(): void {
    this.showDeleteConfirm = false;
  }

  async deleteSelectedEvent(): Promise<void> {
    if (!this.selectedEventId) {
      return;
    }

    try {
      await this.eventService.deleteEvent(this.selectedEventId);
      this.showDeleteConfirm = false;
      this.selectedEventId = null;
      await this.loadEvents();
    } catch (error) {
      this.errorMessage = this.local.eventDeleteError;
      console.error('Delete event error', error);
    }
  }

  phaseSummary(event: EventModel): string {
    return event.phases.join(', ');
  }

  updateScores(event: EventModel): void {
    if (!event.id) {
      return;
    }
    this.router.navigate(['/event/scores', event.id]);
  }

  async printHeights(event: EventModel): Promise<void> {
    try {
      if (!event.id) {
        return;
      }

      const fullEvent = await this.eventService.getEventById(event.id);
      if (!fullEvent || !this.hasParticipants(fullEvent)) {
        this.errorMessage = this.local.eventPrintHeightsNoParticipants;
        return;
      }

      await this.ensureReferenceData();
      const groups = this.buildHeightGroups(fullEvent);
      if (!groups.length) {
        this.errorMessage = this.local.eventPrintHeightsNoParticipants;
        return;
      }

      const printWindow = window.open('', '_blank', 'width=900,height=700');
      if (!printWindow) {
        this.errorMessage = this.local.eventPrintPopupBlocked;
        return;
      }

      const eventTitle = this.escapeHtml(fullEvent.name);
      const sections = groups.map(group => {
        const rows = group.items.map(item => `
          <tr>
            <td>${this.escapeHtml(item.riderName)}</td>
            <td>${this.escapeHtml(item.horseName)}</td>
            <td>${this.escapeHtml(item.horseHeight)}</td>
          </tr>
        `).join('');

        return `
          <section class="level-section">
            <h2>${this.escapeHtml(this.local.levelLabel)} ${group.level}</h2>
            <table>
              <thead>
                <tr>
                  <th>${this.escapeHtml(this.local.riderTitle)}</th>
                  <th>${this.escapeHtml(this.local.horseTitle)}</th>
                  <th>${this.escapeHtml(this.local.heightLabel)}</th>
                </tr>
              </thead>
              <tbody>
                ${rows}
              </tbody>
            </table>
          </section>
        `;
      }).join('');

      const printHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
             <title>${this.escapeHtml(this.local.lowBranchesHeightsTitle)} - ${eventTitle}</title>
            <style>
              body {
                font-family: 'Segoe UI', Arial, sans-serif;
                margin: 24px;
                color: #1f2937;
              }
              h1 {
                margin: 0 0 16px 0;
              }
              .level-section {
                margin-top: 20px;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 8px;
              }
              th, td {
                border: 1px solid #d1d5db;
                padding: 8px;
                text-align: left;
              }
              th {
                background: #f3f4f6;
              }
            </style>
          </head>
          <body>
             <h1>${this.escapeHtml(this.local.lowBranchesHeightsTitle)} - ${eventTitle}</h1>
            ${sections}
          </body>
        </html>
      `;

      printWindow.document.open();
      printWindow.document.write(printHtml);
      printWindow.document.close();
      printWindow.onload = () => {
        printWindow.focus();
        printWindow.print();
      };
    } catch (error) {
      this.errorMessage = this.local.eventPrintHeightsError;
      console.error('Print heights error', error);
    }
  }

  finalResults(event: EventModel): void {
    if (!event.id) {
      return;
    }
    this.router.navigate(['/event/results', event.id]);
  }

  private featurePending(actionName: string, event: EventModel): void {
    if (!event.id) {
      return;
    }
    this.errorMessage = this.local.eventFeaturePending.replace('{action}', actionName);
  }

  hasParticipants(event: EventModel): boolean {
    return Array.isArray(event.participants) && event.participants.length > 0;
  }

  private async ensureReferenceData(): Promise<void> {
    if (this.riders.length > 0 && this.horses.length > 0) {
      return;
    }

    const [riders, horses] = await Promise.all([
      this.riderService.getRiders(),
      this.horseService.getHorses()
    ]);
    this.riders = riders;
    this.horses = horses;
  }

  private buildHeightGroups(event: EventModel): Array<{ level: number; items: Array<{ riderName: string; horseName: string; horseHeight: string }> }> {
    const riderMap = new Map(this.riders.map(item => [item.id, item]));
    const horseMap = new Map(this.horses.map(item => [item.id, item]));
    const levels = [...new Set(event.participants.map(item => item.level))].sort((a, b) => a - b);

    return levels.map(level => ({
      level,
      items: event.participants
        .filter(item => item.level === level)
        .map(item => {
          const rider = riderMap.get(item.riderId);
          const horse = horseMap.get(item.horseId);
          return {
            riderName: rider?.name || this.local.noneValue,
            horseName: horse?.name || this.local.noneValue,
            horseHeight: horse?.height || this.local.noneValue
          };
        })
    }));
  }

  private escapeHtml(value: string): string {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
