import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EventModel, EventPhase, EventParticipantModel } from '../../../models/event.model';
import { RiderModel } from '../../../models/rider.model';
import { ObstacleModel } from '../../../models/obstacle.model';
import { EventService } from '../../../services/event.service';
import { RiderService } from '../../../services/rider.service';
import { ObstacleService } from '../../../services/obstacle.service';
import { LOCAL_TEXT } from '../../../shared/localText';
import { EventUnsavedChangesAware } from '../../../guards/pending-event-changes.guard';

interface EventPtvScoreEntry {
  riderId: number;
  score: number;
}

@Component({
  selector: 'app-event-scores',
  templateUrl: './event-scores.component.html',
  styleUrls: ['./event-scores.component.css']
})
export class EventScoresComponent implements OnInit, EventUnsavedChangesAware {
  local = LOCAL_TEXT;
  event: EventModel | null = null;
  riders: RiderModel[] = [];
  obstacles: ObstacleModel[] = [];
  activePage: EventPhase | null = null;
  selectedObstacleId: number | null = null;
  loading = true;
  errorMessage = '';
  successMessage = '';
  isUnsavedDialogOpen = false;

  // obstacleId -> riderId -> raw input value
  scoreInputs: Record<number, Record<number, string>> = {};
  private savedSnapshot = '';
  private unsavedDialogResolver: ((value: 'stay' | 'save') => void) | null = null;

  constructor(
    private eventService: EventService,
    private riderService: RiderService,
    private obstacleService: ObstacleService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  async ngOnInit(): Promise<void> {
    const eventId = Number(this.route.snapshot.paramMap.get('id'));
    if (!eventId) {
      this.errorMessage = this.local.eventNotFound;
      this.loading = false;
      return;
    }

    await this.loadData(eventId);
  }

  get availablePages(): EventPhase[] {
    if (!this.event) {
      return [];
    }

    const ordered: EventPhase[] = ['POR', 'MA', 'PTV'];
    return ordered.filter(page => this.event?.phases.includes(page));
  }

  get participantLevelsInUse(): number[] {
    if (!this.event) {
      return [];
    }

    return [...new Set(this.event.participants.map(item => item.level))].sort((a, b) => a - b);
  }

  get eventObstacles(): ObstacleModel[] {
    if (!this.event) {
      return [];
    }

    const selectedIds = new Set(this.event.phase3ObstacleIds);
    return this.obstacles.filter(item => item.id && selectedIds.has(item.id));
  }

  participantsForLevel(level: number): EventParticipantModel[] {
    if (!this.event) {
      return [];
    }

    return this.event.participants
      .filter(item => item.level === level)
      .sort((a, b) => (a.riderNumber || 0) - (b.riderNumber || 0));
  }

  riderNameById(riderId: number): string {
    return this.riders.find(item => item.id === riderId)?.name || this.local.noneValue;
  }

  obstacleNameById(obstacleId: number): string {
    return this.eventObstacles.find(item => item.id === obstacleId)?.name || this.local.noneValue;
  }

  async setActivePage(page: EventPhase): Promise<void> {
    if (!this.availablePages.includes(page)) {
      return;
    }

    if (page !== this.activePage && !(await this.canDiscardUnsavedChanges())) {
      return;
    }

    this.activePage = page;

    if (page === 'PTV' && this.selectedObstacleId === null) {
      this.selectedObstacleId = this.eventObstacles[0]?.id || null;
    }
  }

  async selectObstacle(obstacleId?: number): Promise<void> {
    if (!obstacleId) {
      return;
    }

    if (obstacleId !== this.selectedObstacleId && !(await this.canDiscardUnsavedChanges())) {
      return;
    }

    this.selectedObstacleId = obstacleId;
    this.errorMessage = '';
    this.successMessage = '';
  }

  scoreValue(obstacleId: number, riderId: number): string {
    return this.scoreInputs[obstacleId]?.[riderId] ?? '';
  }

  updateScoreInput(obstacleId: number, riderId: number, value: string): void {
    if (!this.scoreInputs[obstacleId]) {
      this.scoreInputs[obstacleId] = {};
    }
    this.scoreInputs[obstacleId][riderId] = this.sanitizeScoreInput(value);
    this.errorMessage = '';
    this.successMessage = '';
  }

  onScoreKeyDown(event: KeyboardEvent): void {
    const allowedControlKeys = new Set([
      'Backspace',
      'Delete',
      'ArrowLeft',
      'ArrowRight',
      'Tab',
      'Home',
      'End'
    ]);

    if (allowedControlKeys.has(event.key)) {
      return;
    }

    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
      return;
    }

    const input = event.target as HTMLInputElement;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const nextValue = `${input.value.slice(0, start)}${event.key}${input.value.slice(end)}`;

    if (!this.isValidPartialScore(nextValue)) {
      event.preventDefault();
    }
  }

  obstacleStatus(obstacleId?: number): 'empty' | 'partial' | 'complete' {
    if (!this.event || !obstacleId) {
      return 'empty';
    }

    const obstacleScores = this.scoreInputs[obstacleId] || {};
    const participantIds = this.event.participants.map(item => item.riderId);
    const total = participantIds.length;
    const validCount = participantIds.filter(riderId => this.isValidScore(obstacleScores[riderId] || '')).length;

    if (validCount === 0) {
      return 'empty';
    }

    if (validCount === total) {
      return 'complete';
    }

    return 'partial';
  }

  isObstacleComplete(obstacleId?: number): boolean {
    return this.obstacleStatus(obstacleId) === 'complete';
  }

  async saveScoresForSelectedObstacle(): Promise<boolean> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.event || !this.event.id || !this.selectedObstacleId) {
      this.errorMessage = this.local.eventScoresSaveError;
      return false;
    }

    const participantIds = this.event.participants.map(item => item.riderId);
    const obstacleScores = this.scoreInputs[this.selectedObstacleId] || {};

    const hasInvalid = participantIds.some(riderId => {
      const raw = String(obstacleScores[riderId] ?? '').trim();
      return raw.length > 0 && !this.isValidScore(raw);
    });

    if (hasInvalid) {
      this.errorMessage = this.local.eventScoresValidationError;
      return false;
    }

    const payload: EventPtvScoreEntry[] = participantIds
      .map(riderId => ({ riderId, raw: String(obstacleScores[riderId] ?? '').trim() }))
      .filter(item => item.raw.length > 0)
      .map(item => ({ riderId: item.riderId, score: Number(item.raw) }));

    try {
      await this.eventService.saveEventPtvScores(this.event.id, this.selectedObstacleId, payload);
      this.successMessage = this.local.eventScoresSaved;
      await this.loadPtvScores(this.event.id);
      this.markSavedState();
      return true;
    } catch (error) {
      this.errorMessage = this.local.eventScoresSaveError;
      console.error('Save PTV scores error', error);
      return false;
    }
  }

  goBack(): void {
    this.router.navigate(['/event']);
  }

  canDiscardUnsavedChanges(): boolean | Promise<boolean> {
    if (!this.hasUnsavedChanges()) {
      return true;
    }
    return this.resolveUnsavedChangeDecision();
  }

  keepEditing(): void {
    this.resolveUnsavedDialog('stay');
  }

  saveChanges(): void {
    this.resolveUnsavedDialog('save');
  }

  private async loadData(eventId: number): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const [event, riders, obstacles] = await Promise.all([
        this.eventService.getEventById(eventId),
        this.riderService.getRiders(),
        this.obstacleService.getObstacles()
      ]);

      if (!event) {
        this.errorMessage = this.local.eventNotFound;
        return;
      }

      this.event = event;
      this.riders = riders;
      this.obstacles = obstacles;
      this.activePage = this.availablePages[0] || null;
      this.selectedObstacleId = this.eventObstacles[0]?.id || null;

      if (event.phases.includes('PTV') && event.id) {
        await this.loadPtvScores(event.id);
      }

      this.markSavedState();
    } catch (error) {
      this.errorMessage = this.local.eventLoadError;
      console.error('Load event scores data error', error);
    } finally {
      this.loading = false;
    }
  }

  private async loadPtvScores(eventId: number): Promise<void> {
    const records = await this.eventService.getEventPtvScores(eventId);
    const nextInputs: Record<number, Record<number, string>> = {};

    if (this.event) {
      for (const obstacleId of this.event.phase3ObstacleIds) {
        nextInputs[obstacleId] = {};
      }
    }

    for (const entry of records) {
      if (!nextInputs[entry.obstacleId]) {
        nextInputs[entry.obstacleId] = {};
      }
      nextInputs[entry.obstacleId][entry.riderId] = String(entry.score);
    }

    this.scoreInputs = nextInputs;
  }

  private isValidScore(value: string): boolean {
    const normalized = String(value).trim();
    return /^(0|[1-9]|10)$/.test(normalized);
  }

  private isValidPartialScore(value: string): boolean {
    const normalized = String(value).trim();
    if (normalized === '') {
      return true;
    }

    if (!/^\d{1,2}$/.test(normalized)) {
      return false;
    }

    if (normalized.length > 1 && normalized.startsWith('0')) {
      return false;
    }

    const numeric = Number(normalized);
    return Number.isInteger(numeric) && numeric >= 0 && numeric <= 10;
  }

  private sanitizeScoreInput(value: string): string {
    const digitsOnly = String(value).replace(/\D/g, '').slice(0, 2);
    if (!digitsOnly) {
      return '';
    }

    const numeric = Number(digitsOnly);
    if (!Number.isInteger(numeric) || numeric < 0) {
      return '';
    }

    if (numeric > 10) {
      return '10';
    }

    return String(numeric);
  }

  private hasUnsavedChanges(): boolean {
    return this.savedSnapshot !== this.buildScoreSnapshot();
  }

  private markSavedState(): void {
    this.savedSnapshot = this.buildScoreSnapshot();
  }

  private buildScoreSnapshot(): string {
    const obstacleIds = Object.keys(this.scoreInputs)
      .map(item => Number(item))
      .filter(item => Number.isInteger(item))
      .sort((a, b) => a - b);

    const normalized: Record<number, Record<number, string>> = {};

    for (const obstacleId of obstacleIds) {
      const riderMap = this.scoreInputs[obstacleId] || {};
      const riderIds = Object.keys(riderMap)
        .map(item => Number(item))
        .filter(item => Number.isInteger(item))
        .sort((a, b) => a - b);

      normalized[obstacleId] = {};
      for (const riderId of riderIds) {
        const raw = String(riderMap[riderId] ?? '').trim();
        if (raw.length > 0) {
          normalized[obstacleId][riderId] = raw;
        }
      }
    }

    return JSON.stringify(normalized);
  }

  private async resolveUnsavedChangeDecision(): Promise<boolean> {
    const decision = await this.openUnsavedChangesDialog();
    if (decision === 'save') {
      return this.saveScoresForSelectedObstacle();
    }
    return false;
  }

  private openUnsavedChangesDialog(): Promise<'stay' | 'save'> {
    if (this.unsavedDialogResolver) {
      return Promise.resolve('stay');
    }

    this.isUnsavedDialogOpen = true;
    return new Promise<'stay' | 'save'>(resolve => {
      this.unsavedDialogResolver = resolve;
    });
  }

  private resolveUnsavedDialog(result: 'stay' | 'save'): void {
    this.isUnsavedDialogOpen = false;
    if (this.unsavedDialogResolver) {
      this.unsavedDialogResolver(result);
      this.unsavedDialogResolver = null;
    }
  }
}
