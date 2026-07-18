import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EventModel,
  EventPhase,
  EventParticipantModel,
  EventPtvTimingModel,
  SaveEventPtvTimingModel
} from '../../../models/event.model';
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

type PtvPanelMode = 'TIMINGS' | 'OBSTACLE';

interface PtvTimingInput {
  startTime: string;
  endTime: string;
  holdTimes: string[];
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
  activePtvPanel: PtvPanelMode = 'OBSTACLE';
  selectedObstacleId: number | null = null;
  loading = true;
  errorMessage = '';
  successMessage = '';
  isUnsavedDialogOpen = false;

  // obstacleId -> riderId -> raw input value
  scoreInputs: Record<number, Record<number, string>> = {};
  timingInputs: Record<number, PtvTimingInput> = {};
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

  trackByLevel(_: number, level: number): number {
    return level;
  }

  trackByParticipant(_: number, participant: EventParticipantModel): number {
    return participant.riderId;
  }

  trackByIndex(index: number): number {
    return index;
  }

  holdInputKey(riderId: number, holdIndex: number): string {
    return `r${riderId}-h${holdIndex}`;
  }

  riderNameById(riderId: number): string {
    return this.riders.find(item => item.id === riderId)?.name || this.local.noneValue;
  }

  obstacleNameById(obstacleId: number): string {
    return this.eventObstacles.find(item => item.id === obstacleId)?.name || this.local.noneValue;
  }

  isPtvTimingsActive(): boolean {
    return this.activePage === 'PTV' && this.activePtvPanel === 'TIMINGS';
  }

  isPtvObstacleActive(obstacleId?: number | null): boolean {
    return this.activePage === 'PTV' && this.activePtvPanel === 'OBSTACLE' && this.selectedObstacleId === obstacleId;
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

    if (page !== 'PTV') {
      this.activePtvPanel = 'OBSTACLE';
    }
  }

  async selectTimingsPanel(): Promise<void> {
    if (this.activePage !== 'PTV') {
      return;
    }

    if (this.activePtvPanel !== 'TIMINGS' && !(await this.canDiscardUnsavedChanges())) {
      return;
    }

    this.activePtvPanel = 'TIMINGS';
    this.errorMessage = '';
    this.successMessage = '';
  }

  async selectObstacle(obstacleId?: number): Promise<void> {
    if (!obstacleId) {
      return;
    }

    const changingPanel = this.activePtvPanel !== 'OBSTACLE';
    const changingObstacle = obstacleId !== this.selectedObstacleId;
    if ((changingPanel || changingObstacle) && !(await this.canDiscardUnsavedChanges())) {
      return;
    }

    this.activePtvPanel = 'OBSTACLE';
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

  onTimeKeyDown(event: KeyboardEvent): void {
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

    if (!this.isValidPartialClockTime(this.sanitizeClockInput(nextValue))) {
      event.preventDefault();
    }
  }

  onHoldKeyDown(event: KeyboardEvent): void {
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

    if (!/^\d$/.test(event.key) && event.key !== ':') {
      event.preventDefault();
      return;
    }

    const input = event.target as HTMLInputElement;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const nextValue = `${input.value.slice(0, start)}${event.key}${input.value.slice(end)}`;

    if (!this.isValidPartialHoldDuration(this.sanitizeDurationInput(nextValue))) {
      event.preventDefault();
    }
  }

  timingValue(riderId: number, field: 'startTime' | 'endTime'): string {
    const timing = this.timingInputs[riderId];
    if (!timing) {
      return '';
    }
    return field === 'startTime' ? timing.startTime : timing.endTime;
  }

  updateTimingValue(riderId: number, field: 'startTime' | 'endTime', value: string): void {
    const timing = this.ensureTimingInput(riderId);
    const nextValue = this.sanitizeClockInput(value);
    if (field === 'startTime') {
      timing.startTime = nextValue;
    } else {
      timing.endTime = nextValue;
    }
    this.errorMessage = '';
    this.successMessage = '';
  }

  isFinishTimeBeforeStart(riderId: number): boolean {
    const timing = this.ensureTimingInput(riderId);
    if (!this.isValidClockTime(timing.startTime) || !this.isValidClockTime(timing.endTime)) {
      return false;
    }

    const start = this.clockTimeToMinutes(timing.startTime);
    const end = this.clockTimeToMinutes(timing.endTime);
    return start !== null && end !== null && end < start;
  }

  holdValues(riderId: number): string[] {
    return this.ensureTimingInput(riderId).holdTimes;
  }

  addHoldTime(riderId: number): void {
    const timing = this.ensureTimingInput(riderId);
    timing.holdTimes.push('');
    const newIndex = timing.holdTimes.length - 1;
    setTimeout(() => this.focusHoldInput(riderId, newIndex), 0);
    this.errorMessage = '';
    this.successMessage = '';
  }

  removeHoldTime(riderId: number, index: number): void {
    const timing = this.ensureTimingInput(riderId);
    timing.holdTimes = timing.holdTimes.filter((_, idx) => idx !== index);
    this.errorMessage = '';
    this.successMessage = '';
  }

  updateHoldTime(riderId: number, index: number, value: string): void {
    const timing = this.ensureTimingInput(riderId);
    timing.holdTimes[index] = this.sanitizeDurationInput(value);
    this.errorMessage = '';
    this.successMessage = '';
  }

  calculatedNetTime(riderId: number): string {
    const totalSeconds = this.calculatedNetTimeSeconds(riderId);
    if (totalSeconds === null) {
      return this.local.eventTimingsNoTimeValue;
    }

    return this.secondsToMinuteSecond(totalSeconds);
  }

  levelTargetTime(level: number): string {
    if (!this.event) {
      return this.local.eventTimingsNoTimeValue;
    }

    const targetTime = String(this.event.ptvCourseTimings?.[level] ?? '').trim();
    return this.isValidHoldDuration(targetTime) ? this.normalizeHoldInput(targetTime) : this.local.eventTimingsNoTimeValue;
  }

  timingScore(riderId: number, level: number): string {
    const netTimeSeconds = this.calculatedNetTimeSeconds(riderId);
    const targetTimeSeconds = this.durationToSeconds(this.levelTargetTime(level));
    if (netTimeSeconds === null || targetTimeSeconds === null) {
      return this.local.eventTimingsScorePendingValue;
    }

    const secondsOver = netTimeSeconds - targetTimeSeconds;
    return secondsOver > 0 ? `-${secondsOver}` : '0';
  }

  private calculatedNetTimeSeconds(riderId: number): number | null {
    const timing = this.ensureTimingInput(riderId);
    if (!this.isValidClockTime(timing.startTime) || !this.isValidClockTime(timing.endTime)) {
      return null;
    }

    const start = this.clockTimeToMinutes(timing.startTime);
    const end = this.clockTimeToMinutes(timing.endTime);
    if (start === null || end === null || end < start) {
      return null;
    }

    const holdTotalSeconds = timing.holdTimes
      .filter(value => this.isValidHoldDuration(value))
      .reduce((sum, value) => {
        const seconds = this.durationToSeconds(value);
        return sum + (seconds ?? 0);
      }, 0);

    const elapsedSeconds = (end - start) * 60;
    return Math.max(0, elapsedSeconds - holdTotalSeconds);
  }

  timingStatus(riderId: number): 'empty' | 'partial' | 'complete' {
    const timing = this.ensureTimingInput(riderId);
    const startTime = this.normalizeClockInput(timing.startTime);
    const endTime = this.normalizeClockInput(timing.endTime);
    const holdTimes = timing.holdTimes
      .map(value => this.normalizeHoldInput(value))
      .filter(value => value.length > 0);

    const hasAnyValue = startTime.length > 0 || endTime.length > 0 || holdTimes.length > 0;
    if (!hasAnyValue) {
      return 'empty';
    }

    const start = this.clockTimeToMinutes(startTime);
    const end = this.clockTimeToMinutes(endTime);
    const holdsAreValid = holdTimes.every(value => this.isValidHoldDuration(value));
    if (start !== null && end !== null && end >= start && holdsAreValid) {
      return 'complete';
    }

    return 'partial';
  }

  timingsOverallStatus(): 'empty' | 'partial' | 'complete' {
    if (!this.event || this.event.participants.length === 0) {
      return 'empty';
    }

    const statuses = this.event.participants.map(item => this.timingStatus(item.riderId));
    if (statuses.every(status => status === 'empty')) {
      return 'empty';
    }

    if (statuses.every(status => status === 'complete')) {
      return 'complete';
    }

    return 'partial';
  }

  isTimingsComplete(): boolean {
    return this.timingsOverallStatus() === 'complete';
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

  async savePtvTimings(): Promise<boolean> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.event || !this.event.id) {
      this.errorMessage = this.local.eventTimingsSaveError;
      return false;
    }

    const participantIds = this.event.participants.map(item => item.riderId);

    const hasInvalid = participantIds.some(riderId => {
      const timing = this.ensureTimingInput(riderId);
      const startTime = this.normalizeClockInput(timing.startTime);
      const endTime = this.normalizeClockInput(timing.endTime);
      const holdTimes = timing.holdTimes
        .map(value => this.normalizeHoldInput(value))
        .filter(value => value.length > 0);

      const hasAnyValue = startTime.length > 0 || endTime.length > 0 || holdTimes.length > 0;
      if (!hasAnyValue) {
        return false;
      }

      if (!this.isValidClockTime(startTime) || !this.isValidClockTime(endTime)) {
        return true;
      }

      const start = this.clockTimeToMinutes(startTime);
      const end = this.clockTimeToMinutes(endTime);
      if (start === null || end === null || end < start) {
        return true;
      }

      return holdTimes.some(value => !this.isValidHoldDuration(value));
    });

    if (hasInvalid) {
      this.errorMessage = this.local.eventTimingsValidationError;
      return false;
    }

    const payload: SaveEventPtvTimingModel[] = participantIds
      .map(riderId => {
        const timing = this.ensureTimingInput(riderId);
        const startTime = this.normalizeClockInput(timing.startTime);
        const endTime = this.normalizeClockInput(timing.endTime);
        const holdTimes = timing.holdTimes
          .map(value => this.normalizeHoldInput(value))
          .filter(value => value.length > 0);

        const hasAnyValue = startTime.length > 0 || endTime.length > 0 || holdTimes.length > 0;
        if (!hasAnyValue) {
          return null;
        }

        return {
          riderId,
          startTime,
          endTime,
          holdTimes
        };
      })
      .filter((item): item is SaveEventPtvTimingModel => item !== null);

    try {
      await this.eventService.saveEventPtvTimings(this.event.id, payload);
      this.successMessage = this.local.eventTimingsSaved;
      await this.loadPtvTimings(this.event.id);
      this.markSavedState();
      return true;
    } catch (error) {
      this.errorMessage = this.local.eventTimingsSaveError;
      console.error('Save PTV timings error', error);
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
        await this.loadPtvTimings(event.id);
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

  private async loadPtvTimings(eventId: number): Promise<void> {
    const records: EventPtvTimingModel[] = await this.eventService.getEventPtvTimings(eventId);
    const nextInputs: Record<number, PtvTimingInput> = {};

    if (this.event) {
      for (const participant of this.event.participants) {
        nextInputs[participant.riderId] = {
          startTime: '',
          endTime: '',
          holdTimes: []
        };
      }
    }

    for (const entry of records) {
      nextInputs[entry.riderId] = {
        startTime: this.sanitizeClockInput(entry.startTime),
        endTime: this.sanitizeClockInput(entry.endTime),
        holdTimes: (Array.isArray(entry.holdTimes) ? entry.holdTimes : [])
          .map(value => this.sanitizeDurationInput(value))
          .filter(value => value.length > 0)
      };
    }

    this.timingInputs = nextInputs;
  }

  private isValidScore(value: string): boolean {
    const normalized = String(value).trim();
    return /^(0|[1-9]|10)$/.test(normalized);
  }

  private isValidClockTime(value: string): boolean {
    return this.clockTimeToMinutes(value) !== null;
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

  private isValidPartialClockTime(value: string): boolean {
    const normalized = String(value).trim();
    if (normalized === '') {
      return true;
    }

    if (!/^\d{1,2}(:\d{0,2})?$/.test(normalized)) {
      return false;
    }

    const parts = normalized.split(':');
    if (parts.length > 2) {
      return false;
    }

    const hours = parts[0] ?? '';
    if (hours.length > 2) {
      return false;
    }

    if (hours.length > 0 && Number(hours) > 23) {
      return false;
    }

    if (parts.length === 2) {
      const minutes = parts[1] ?? '';
      if (minutes.length > 2) {
        return false;
      }

      if (minutes.length > 0 && Number(minutes) > 59) {
        return false;
      }
    }

    return true;
  }

  private sanitizeClockInput(value: string): string {
    const raw = String(value).replace(/[^0-9:]/g, '');
    if (!raw) {
      return '';
    }

    const firstColon = raw.indexOf(':');
    if (firstColon >= 0) {
      const hours = raw.slice(0, firstColon).replace(/:/g, '').slice(0, 2);
      const minutes = raw.slice(firstColon + 1).replace(/:/g, '').slice(0, 2);
      return `${hours}:${minutes}`;
    }

    const digitsOnly = raw.replace(/:/g, '').slice(0, 4);
    if (digitsOnly.length <= 2) {
      return digitsOnly;
    }

    return `${digitsOnly.slice(0, 2)}:${digitsOnly.slice(2, 4)}`;
  }

  private normalizeClockInput(value: string): string {
    const normalized = String(value).trim();
    if (!normalized) {
      return '';
    }

    const match = normalized.match(/^(\d{1,2}):(\d{1,2})$/);
    if (!match) {
      return normalized;
    }

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return normalized;
    }

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  private isValidPartialHoldDuration(value: string): boolean {
    const normalized = String(value).trim();
    if (normalized === '') {
      return true;
    }

    if (!/^\d{1,2}(:\d{0,2})?$/.test(normalized)) {
      return false;
    }

    const parts = normalized.split(':');
    const minutes = parts[0] ?? '';
    if (minutes.length > 2) {
      return false;
    }

    if (minutes.length > 0 && Number(minutes) > 59) {
      return false;
    }

    if (parts.length === 2) {
      const seconds = parts[1] ?? '';
      if (seconds.length > 2) {
        return false;
      }

      if (seconds.length > 0 && Number(seconds) > 59) {
        return false;
      }
    }

    return true;
  }

  private sanitizeDurationInput(value: string): string {
    const raw = String(value).replace(/[^0-9:]/g, '');
    if (!raw) {
      return '';
    }

    const firstColon = raw.indexOf(':');
    if (firstColon >= 0) {
      const minutes = raw.slice(0, firstColon).replace(/:/g, '').slice(0, 2);
      const seconds = raw.slice(firstColon + 1).replace(/:/g, '').slice(0, 2);
      return `${minutes}:${seconds}`;
    }

    const digitsOnly = raw.replace(/:/g, '').slice(0, 4);
    if (digitsOnly.length <= 2) {
      return digitsOnly;
    }

    return `${digitsOnly.slice(0, 2)}:${digitsOnly.slice(2, 4)}`;
  }

  private normalizeHoldInput(value: string): string {
    const normalized = String(value).trim();
    if (!normalized) {
      return '';
    }

    const match = normalized.match(/^(\d{1,2}):(\d{1,2})$/);
    if (!match) {
      return normalized;
    }

    const minutes = Number(match[1]);
    const seconds = Number(match[2]);
    if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return normalized;
    }

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  private isValidHoldDuration(value: string): boolean {
    return this.durationToSeconds(value) !== null;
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

    const timingRiderIds = Object.keys(this.timingInputs)
      .map(item => Number(item))
      .filter(item => Number.isInteger(item))
      .sort((a, b) => a - b);

    const normalizedTimings: Record<number, PtvTimingInput> = {};
    for (const riderId of timingRiderIds) {
      const value = this.timingInputs[riderId] || { startTime: '', endTime: '', holdTimes: [] };
      normalizedTimings[riderId] = {
        startTime: String(value.startTime ?? '').trim(),
        endTime: String(value.endTime ?? '').trim(),
        holdTimes: (Array.isArray(value.holdTimes) ? value.holdTimes : [])
          .map(item => String(item ?? '').trim())
          .filter(item => item.length > 0)
      };
    }

    return JSON.stringify({ scores: normalized, timings: normalizedTimings });
  }

  private async resolveUnsavedChangeDecision(): Promise<boolean> {
    const decision = await this.openUnsavedChangesDialog();
    if (decision === 'save') {
      return this.saveCurrentContext();
    }
    return false;
  }

  private async saveCurrentContext(): Promise<boolean> {
    if (this.activePage === 'PTV' && this.activePtvPanel === 'TIMINGS') {
      return this.savePtvTimings();
    }

    if (this.activePage === 'PTV' && this.activePtvPanel === 'OBSTACLE') {
      return this.saveScoresForSelectedObstacle();
    }

    return true;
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

  private ensureTimingInput(riderId: number): PtvTimingInput {
    if (!this.timingInputs[riderId]) {
      this.timingInputs[riderId] = {
        startTime: '',
        endTime: '',
        holdTimes: []
      };
    }
    return this.timingInputs[riderId];
  }

  private clockTimeToMinutes(value: string): number | null {
    const normalized = this.normalizeClockInput(value);
    const match = normalized.match(/^(\d{2}):(\d{2})$/);
    if (!match) {
      return null;
    }

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
      return null;
    }

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }

    return (hours * 60) + minutes;
  }

  private durationToSeconds(value: string): number | null {
    const normalized = this.normalizeHoldInput(value);
    const match = normalized.match(/^(\d{2}):(\d{2})$/);
    if (!match) {
      return null;
    }

    const minutes = Number(match[1]);
    const seconds = Number(match[2]);
    if (!Number.isInteger(minutes) || !Number.isInteger(seconds)) {
      return null;
    }

    if (minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return null;
    }

    return (minutes * 60) + seconds;
  }

  private secondsToMinuteSecond(seconds: number): string {
    const safe = Math.max(0, Math.floor(seconds));
    const totalMinutes = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(totalMinutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  private focusHoldInput(riderId: number, holdIndex: number): void {
    const key = this.holdInputKey(riderId, holdIndex);
    const input = document.querySelector<HTMLInputElement>(`input[data-hold-key="${key}"]`);
    input?.focus();
    input?.select();
  }

  private minutesToClock(minutes: number): string {
    const safe = Math.max(0, Math.floor(minutes));
    const hours = Math.floor(safe / 60);
    const mins = safe % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }
}
