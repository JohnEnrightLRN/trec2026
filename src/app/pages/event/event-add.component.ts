import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { EventModel, EventParticipantModel, EventPhase } from '../../models/event.model';
import { RiderModel } from '../../models/rider.model';
import { HorseModel } from '../../models/horse.model';
import { ObstacleModel } from '../../models/obstacle.model';
import { EventService } from '../../services/event.service';
import { RiderService } from '../../services/rider.service';
import { HorseService } from '../../services/horse.service';
import { ObstacleService } from '../../services/obstacle.service';
import { LOCAL_TEXT } from '../../shared/localText';
import { EventUnsavedChangesAware } from '../../guards/pending-event-changes.guard';

@Component({
  selector: 'app-event-add',
  templateUrl: './event-add.component.html',
  styleUrls: ['./event-add.component.css']
})
export class EventAddComponent implements OnInit, EventUnsavedChangesAware {
  local = LOCAL_TEXT;
  errorMessage = '';
  successMessage = '';
  activePage: 'GENERAL' | 'PARTICIPANTS' | 'POR' | 'MA' | 'PTV' = 'GENERAL';

  model: EventModel = this.emptyEvent();
  riders: RiderModel[] = [];
  horses: HorseModel[] = [];
  obstacles: ObstacleModel[] = [];

  selectedRiderId: number | null = null;
  selectedHorseId: number | null = null;
  selectedParticipantLevel = 1;
  selectedParticipantClassification: 'Individual' | 'Pair' = 'Individual';
  selectedLinkedParticipantRiderId: number | null = null;
  editingParticipantRiderId: number | null = null;
  private initialStateSnapshot = '';
  isUnsavedDialogOpen = false;
  private unsavedDialogResolver: ((value: 'stay' | 'discard' | 'save') => void) | null = null;

  constructor(
    private eventService: EventService,
    private riderService: RiderService,
    private horseService: HorseService,
    private obstacleService: ObstacleService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.markSavedState();
    this.loadLookupData();
  }

  emptyEvent(): EventModel {
    return {
      name: '',
      eventDescription: '',
      eventStartDate: '',
      eventEndDate: '',
      dateOfEvent: '',
      locationText: '',
      locationMapLink: '',
      eventLogo: '',
      levels: [1],
      phases: [],
      participants: [],
      phase3ObstacleIds: [],
      ptvCourseTimings: {}
    };
  }

  get levels(): number[] {
    return [1, 2, 3, 4];
  }

  get selectedObstacleCount(): number {
    return this.model.phase3ObstacleIds.length;
  }

  get availableRiders(): RiderModel[] {
    const usedRiderIds = new Set(this.model.participants.map(item => item.riderId));
    return this.riders.filter(item => {
      if (!item.id) {
        return false;
      }
      if (this.editingParticipantRiderId && item.id === this.editingParticipantRiderId) {
        return true;
      }
      return !usedRiderIds.has(item.id);
    });
  }

  get availableLinkPairParticipants(): EventParticipantModel[] {
    return this.model.participants
      .filter(item => item.riderId !== this.selectedRiderId && this.isIndividualParticipant(item) && item.level === this.selectedParticipantLevel)
      .sort((a, b) => (a.riderNumber || 0) - (b.riderNumber || 0));
  }

  get isRiderSelectionDisabled(): boolean {
    return this.editingParticipantRiderId !== null;
  }

  get isHorseSelectionDisabled(): boolean {
    return !this.selectedRiderId;
  }

  get isLinkPairDisabled(): boolean {
    return this.selectedParticipantClassification !== 'Pair' || !this.selectedRiderId;
  }

  get currentRiderNumber(): number {
    if (this.editingParticipantRiderId !== null) {
      const participant = this.model.participants.find(item => item.riderId === this.editingParticipantRiderId);
      return participant?.riderNumber || 1;
    }
    const maxNumber = this.model.participants.reduce((max, item) => Math.max(max, item.riderNumber || 0), 0);
    return maxNumber + 1;
  }

  get availablePages(): Array<'GENERAL' | 'PARTICIPANTS' | 'POR' | 'MA' | 'PTV'> {
    const pages: Array<'GENERAL' | 'PARTICIPANTS' | 'POR' | 'MA' | 'PTV'> = ['GENERAL'];
    if (this.model.levels.length > 0) {
      pages.push('PARTICIPANTS');
    }
    if (this.hasPhase('POR')) {
      pages.push('POR');
    }
    if (this.hasPhase('MA')) {
      pages.push('MA');
    }
    if (this.hasPhase('PTV')) {
      pages.push('PTV');
    }
    return pages;
  }

  get participantLevelsInUse(): number[] {
    return [...new Set(this.model.participants.map(item => item.level))].sort((a, b) => a - b);
  }

  participantsForLevel(level: number): EventParticipantModel[] {
    return this.model.participants
      .filter(item => item.level === level)
      .sort((a, b) => (a.riderNumber || 0) - (b.riderNumber || 0));
  }

  async setActivePage(page: 'GENERAL' | 'PARTICIPANTS' | 'POR' | 'MA' | 'PTV'): Promise<void> {
    if (page !== 'GENERAL' && !this.availablePages.includes(page)) {
      return;
    }

    if (page !== this.activePage && !(await this.canDiscardUnsavedChanges())) {
      return;
    }

    this.activePage = page;
  }

  isPageEnabled(page: 'GENERAL' | 'PARTICIPANTS' | 'POR' | 'MA' | 'PTV'): boolean {
    return page === 'GENERAL' || this.availablePages.includes(page);
  }

  isLevelSelected(level: number): boolean {
    return this.model.levels.includes(level);
  }

  toggleLevel(level: number): void {
    if (this.isLevelSelected(level)) {
      this.model.levels = this.model.levels.filter(item => item !== level);
    } else {
      this.model.levels = [...this.model.levels, level].sort((a, b) => a - b);
    }

    this.model.participants = this.model.participants.filter(item => this.model.levels.includes(item.level));
    this.model.ptvCourseTimings = this.buildPtvCourseTimings(this.model.ptvCourseTimings);
    this.normalizePairLinks();

    if (this.selectedParticipantLevel && !this.model.levels.includes(this.selectedParticipantLevel)) {
      this.selectedParticipantLevel = this.model.levels[0] || 1;
    }
  }

  hasPhase(phase: EventPhase): boolean {
    return this.model.phases.includes(phase);
  }

  togglePhase(phase: EventPhase): void {
    if (this.hasPhase(phase)) {
      this.model.phases = this.model.phases.filter(item => item !== phase);
    } else {
      this.model.phases = [...this.model.phases, phase];
    }

    if (!this.hasPhase('PTV')) {
      this.model.phase3ObstacleIds = [];
      if (this.activePage === 'PTV') {
        this.activePage = 'GENERAL';
      }
    }

    if (!this.hasPhase('POR') && this.activePage === 'POR') {
      this.activePage = 'GENERAL';
    }

    if (!this.hasPhase('MA') && this.activePage === 'MA') {
      this.activePage = 'GENERAL';
    }
  }

  async loadLookupData(): Promise<void> {
    try {
      const [riders, horses, obstacles] = await Promise.all([
        this.riderService.getRiders(),
        this.horseService.getHorses(),
        this.obstacleService.getObstacles()
      ]);
      this.riders = riders;
      this.horses = horses;
      this.obstacles = obstacles;
    } catch (error) {
      this.errorMessage = this.local.eventLookupLoadError;
      console.error('Event lookup load error', error);
    }
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0] ? input.files[0] : null;

    if (!file) {
      this.model.eventLogo = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.model.eventLogo = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  }

  removeLogo(): void {
    this.model.eventLogo = '';
  }

  getInitials(text: string): string {
    const parts = text.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return 'EV';
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  addParticipant(): void {
    const isEditMode = this.editingParticipantRiderId !== null;

    if (!this.selectedRiderId || !this.selectedHorseId) {
      this.errorMessage = this.local.eventParticipantSelectionError;
      return;
    }

    if (!this.model.levels.includes(this.selectedParticipantLevel)) {
      this.errorMessage = this.local.eventParticipantLevelError;
      return;
    }

    const exists = this.model.participants.some(item => item.riderId === this.selectedRiderId && item.riderId !== this.editingParticipantRiderId);
    if (exists) {
      this.errorMessage = this.local.eventParticipantDuplicateError;
      return;
    }

    if (this.selectedParticipantClassification === 'Pair' && !this.selectedLinkedParticipantRiderId) {
      this.errorMessage = this.local.eventPairLinkRequiredError;
      return;
    }

    if (this.selectedParticipantClassification === 'Pair' && this.selectedLinkedParticipantRiderId === this.selectedRiderId) {
      this.errorMessage = this.local.eventPairLinkRequiredError;
      return;
    }

    const riderNumber = isEditMode
      ? (this.model.participants.find(item => item.riderId === this.editingParticipantRiderId)?.riderNumber || this.currentRiderNumber)
      : this.currentRiderNumber;

    const participant: EventParticipantModel = {
      riderId: this.selectedRiderId,
      riderNumber,
      horseId: this.selectedHorseId,
      level: this.selectedParticipantLevel,
      classification: this.selectedParticipantClassification,
      linkedParticipantRiderId: this.selectedParticipantClassification === 'Pair' ? this.selectedLinkedParticipantRiderId : null
    };

    const existingIndex = this.model.participants.findIndex(item => item.riderId === participant.riderId);
    if (existingIndex >= 0) {
      this.model.participants[existingIndex] = participant;
      this.model.participants = [...this.model.participants];
    } else {
      this.model.participants = [...this.model.participants, participant];
    }

    this.applyPairLinkRules(participant);
    this.normalizePairLinks();
    this.resetParticipantEditor();
    this.errorMessage = '';
  }

  removeParticipant(index: number): void {
    const removed = this.model.participants[index];
    this.model.participants = this.model.participants.filter((_, idx) => idx !== index);
    if (removed) {
      this.model.participants = this.model.participants.map(item => {
        if (item.linkedParticipantRiderId === removed.riderId) {
          return {
            ...item,
            classification: 'Individual',
            linkedParticipantRiderId: null
          };
        }
        return item;
      });
    }
    if (this.editingParticipantRiderId === removed?.riderId) {
      this.resetParticipantEditor();
    }
  }

  editParticipant(participant: EventParticipantModel): void {
    this.editingParticipantRiderId = participant.riderId;
    this.selectedRiderId = participant.riderId;
    this.selectedHorseId = participant.horseId;
    this.selectedParticipantLevel = participant.level;
    this.selectedParticipantClassification = participant.classification || 'Individual';
    this.selectedLinkedParticipantRiderId = participant.linkedParticipantRiderId || null;
  }

  cancelParticipantEdit(): void {
    this.resetParticipantEditor();
  }

  onRiderSelectionChange(): void {
    if (!this.selectedRiderId) {
      this.selectedHorseId = null;
      this.selectedLinkedParticipantRiderId = null;
      return;
    }

    const rider = this.riders.find(item => item.id === this.selectedRiderId);
    const preferredHorseId = rider?.horseId ?? null;
    if (preferredHorseId && this.horses.some(horse => horse.id === preferredHorseId)) {
      this.selectedHorseId = preferredHorseId;
      return;
    }

    this.selectedHorseId = null;
  }

  onClassificationChange(): void {
    if (this.selectedParticipantClassification !== 'Pair') {
      this.selectedLinkedParticipantRiderId = null;
      return;
    }

    const allowed = this.availableLinkPairParticipants.some(item => item.riderId === this.selectedLinkedParticipantRiderId);
    if (!allowed) {
      this.selectedLinkedParticipantRiderId = null;
    }
  }

  onParticipantLevelChange(): void {
    if (this.selectedParticipantClassification !== 'Pair') {
      return;
    }

    const allowed = this.availableLinkPairParticipants.some(item => item.riderId === this.selectedLinkedParticipantRiderId);
    if (!allowed) {
      this.selectedLinkedParticipantRiderId = null;
    }
  }

  private isIndividualParticipant(participant: EventParticipantModel): boolean {
    return !participant.classification || participant.classification === 'Individual';
  }

  private applyPairLinkRules(participant: EventParticipantModel): void {
    this.model.participants = this.model.participants.map(item => {
      if (item.riderId === participant.riderId) {
        return participant;
      }

      if (item.linkedParticipantRiderId === participant.riderId) {
        return {
          ...item,
          classification: 'Individual',
          linkedParticipantRiderId: null
        };
      }

      return item;
    });

    if (participant.classification !== 'Pair' || !participant.linkedParticipantRiderId) {
      return;
    }

    this.model.participants = this.model.participants.map(item => {
      if (item.riderId === participant.linkedParticipantRiderId) {
        return {
          ...item,
          classification: 'Pair',
          linkedParticipantRiderId: participant.riderId
        };
      }

      if (item.riderId !== participant.riderId && item.linkedParticipantRiderId === participant.linkedParticipantRiderId) {
        return {
          ...item,
          classification: 'Individual',
          linkedParticipantRiderId: null
        };
      }

      return item;
    });
  }

  private normalizePairLinks(): void {
    const riderIds = new Set(this.model.participants.map(item => item.riderId));
    this.model.participants = this.model.participants.map(item => {
      if (item.classification === 'Pair') {
        if (!item.linkedParticipantRiderId || !riderIds.has(item.linkedParticipantRiderId) || item.linkedParticipantRiderId === item.riderId) {
          return {
            ...item,
            classification: 'Individual',
            linkedParticipantRiderId: null
          };
        }
      }
      return item;
    });
  }

  private resetParticipantEditor(): void {
    this.editingParticipantRiderId = null;
    this.selectedRiderId = null;
    this.selectedHorseId = null;
    this.selectedParticipantLevel = this.model.levels[0] || 1;
    this.selectedParticipantClassification = 'Individual';
    this.selectedLinkedParticipantRiderId = null;
  }

  riderNameById(id: number): string {
    return this.riders.find(item => item.id === id)?.name || this.local.noneValue;
  }

  horseNameById(id: number): string {
    return this.horses.find(item => item.id === id)?.name || this.local.noneValue;
  }

  isJuniorRiderById(riderId: number): boolean {
    const rider = this.riders.find(item => item.id === riderId);
    if (!rider) {
      return false;
    }
    return (rider.riderType || this.getRiderTypeFromDob(rider.dob)) === 'junior';
  }

  toggleObstacle(id?: number): void {
    if (!id) {
      return;
    }

    if (this.model.phase3ObstacleIds.includes(id)) {
      this.model.phase3ObstacleIds = this.model.phase3ObstacleIds.filter(item => item !== id);
    } else {
      this.model.phase3ObstacleIds = [...this.model.phase3ObstacleIds, id];
    }
  }

  isObstacleSelected(id?: number): boolean {
    return Boolean(id && this.model.phase3ObstacleIds.includes(id));
  }

  ptvCourseTimingValue(level: number): string {
    return this.model.ptvCourseTimings[level] ?? '';
  }

  updatePtvCourseTiming(level: number, value: string): void {
    this.model.ptvCourseTimings = {
      ...this.model.ptvCourseTimings,
      [level]: this.sanitizePtvCourseTiming(value)
    };
  }

  onPtvCourseTimingKeyDown(event: KeyboardEvent): void {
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

    if (!this.isValidPartialPtvCourseTiming(this.sanitizePtvCourseTiming(nextValue))) {
      event.preventDefault();
    }
  }

  validateModel(): boolean {
    this.syncEventDates();

    const hasValidDateRange = Boolean(
      this.model.eventStartDate &&
      this.model.eventEndDate &&
      this.model.eventStartDate <= this.model.eventEndDate
    );

    const hasBaseFields = Boolean(
      this.model.name &&
      this.model.eventDescription &&
      hasValidDateRange &&
      this.model.locationText
    );

    const hasLevels = this.model.levels.length > 0;
    const hasRequiredPtvCourseTimings = !this.hasPhase('PTV') || this.model.levels.every(level => this.isValidPtvCourseTiming(this.ptvCourseTimingValue(level)));
    return hasBaseFields && hasLevels && hasRequiredPtvCourseTimings;
  }

  async onSubmit(): Promise<void> {
    await this.persistEvent();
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

  discardChanges(): void {
    this.resolveUnsavedDialog('discard');
  }

  saveChanges(): void {
    this.resolveUnsavedDialog('save');
  }

  private syncEventDates(): void {
    const startDate = String(this.model.eventStartDate ?? '').trim();
    const endDate = String(this.model.eventEndDate ?? '').trim();
    this.model.eventStartDate = startDate;
    this.model.eventEndDate = endDate;
    this.model.dateOfEvent = startDate;
    this.model.ptvCourseTimings = this.buildPtvCourseTimings(this.model.ptvCourseTimings);
  }

  private hasUnsavedChanges(): boolean {
    this.syncEventDates();
    return this.initialStateSnapshot !== this.serializeModel(this.model);
  }

  private getRiderTypeFromDob(dob: string): 'senior' | 'junior' {
    const birthDate = new Date(dob);
    if (Number.isNaN(birthDate.getTime())) {
      return 'senior';
    }

    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    const beforeBirthday = monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate());
    if (beforeBirthday) {
      age -= 1;
    }

    return age < 18 ? 'junior' : 'senior';
  }

  private markSavedState(): void {
    this.syncEventDates();
    this.initialStateSnapshot = this.serializeModel(this.model);
  }

  private serializeModel(model: EventModel): string {
    return JSON.stringify(model);
  }

  private buildPtvCourseTimings(source: Record<number, string>): Record<number, string> {
    return this.model.levels.reduce((result, level) => {
      result[level] = this.sanitizePtvCourseTiming(source[level] ?? '');
      return result;
    }, {} as Record<number, string>);
  }

  private isValidPartialPtvCourseTiming(value: string): boolean {
    const normalized = String(value).trim();
    if (normalized === '') {
      return true;
    }

    if (!/^\d{1,2}(:\d{0,2})?$/.test(normalized)) {
      return false;
    }

    const parts = normalized.split(':');
    const seconds = parts[1] ?? '';
    return seconds.length <= 2 && (seconds.length === 0 || Number(seconds) <= 59);
  }

  private sanitizePtvCourseTiming(value: string): string {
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

  private isValidPtvCourseTiming(value: string): boolean {
    return /^\d{1,2}:[0-5]\d$/.test(String(value).trim());
  }

  private openUnsavedChangesDialog(): Promise<'stay' | 'discard' | 'save'> {
    if (this.unsavedDialogResolver) {
      return Promise.resolve('stay');
    }

    this.isUnsavedDialogOpen = true;
    return new Promise<'stay' | 'discard' | 'save'>(resolve => {
      this.unsavedDialogResolver = resolve;
    });
  }

  private resolveUnsavedDialog(result: 'stay' | 'discard' | 'save'): void {
    this.isUnsavedDialogOpen = false;
    if (this.unsavedDialogResolver) {
      this.unsavedDialogResolver(result);
      this.unsavedDialogResolver = null;
    }
  }

  private async resolveUnsavedChangeDecision(): Promise<boolean> {
    const decision = await this.openUnsavedChangesDialog();
    if (decision === 'discard') {
      return true;
    }
    if (decision === 'save') {
      return this.persistEvent();
    }
    return false;
  }

  private async persistEvent(): Promise<boolean> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.validateModel()) {
      this.errorMessage = this.local.eventRequiredFieldsError;
      return false;
    }

    try {
      const isUpdate = Boolean(this.model.id);
      const savedEvent = isUpdate
        ? await this.eventService.updateEvent(this.model)
        : await this.eventService.addEvent(this.model);
      this.model = savedEvent;
      this.markSavedState();
      this.successMessage = isUpdate ? this.local.eventUpdateSuccess : this.local.eventSaveSuccess;
      return true;
    } catch (error) {
      this.errorMessage = this.local.eventSaveError;
      console.error('Event save error', error);
      return false;
    }
  }
}
