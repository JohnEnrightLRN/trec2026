import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LOCAL_TEXT } from '../../shared/localText';
import { HorseModel } from '../../models/horse.model';
import { HorseService } from '../../services/horse.service';

@Component({
  selector: 'app-horse-list',
  templateUrl: './horse-list.component.html',
  styleUrls: ['./horse-list.component.css']
})
export class HorseListComponent implements OnInit {
  local = LOCAL_TEXT;
  horses: HorseModel[] = [];
  errorMessage = '';
  selectedHorseId: number | null = null;
  showDeleteConfirm = false;

  constructor(private horseService: HorseService, private router: Router) {}

  ngOnInit(): void {
    this.loadHorses();
  }

  async loadHorses(): Promise<void> {
    try {
      this.horses = await this.horseService.getHorses();
      if (this.selectedHorseId && !this.horses.find(horse => horse.id === this.selectedHorseId)) {
        this.selectedHorseId = null;
      }
    } catch (error) {
      this.errorMessage = 'Failed to load horses';
      console.error('Load horses error', error);
    }
  }

  addNew(): void {
    this.router.navigate(['/horse/add']);
  }

  selectHorse(horse: HorseModel): void {
    if (!horse.id) {
      return;
    }
    this.selectedHorseId = horse.id;
    this.errorMessage = '';
  }

  getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return '?';
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  isSelected(horse: HorseModel): boolean {
    return Boolean(horse.id && horse.id === this.selectedHorseId);
  }

  get selectedHorse(): HorseModel | undefined {
    return this.horses.find(horse => horse.id === this.selectedHorseId);
  }

  editSelectedHorse(): void {
    if (!this.selectedHorseId) {
      this.errorMessage = this.local.selectHorseFirstError;
      return;
    }
    this.router.navigate(['/horse/edit', this.selectedHorseId]);
  }

  openDeleteConfirm(): void {
    if (!this.selectedHorseId) {
      this.errorMessage = this.local.selectHorseFirstError;
      return;
    }
    this.showDeleteConfirm = true;
    this.errorMessage = '';
  }

  cancelDelete(): void {
    this.showDeleteConfirm = false;
  }

  async deleteSelectedHorse(): Promise<void> {
    if (!this.selectedHorseId) {
      return;
    }

    try {
      await this.horseService.deleteHorse(this.selectedHorseId);
      this.showDeleteConfirm = false;
      this.selectedHorseId = null;
      await this.loadHorses();
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = 'Failed to delete horse';
      console.error('Delete horse error', error);
    }
  }
}
