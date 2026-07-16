import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RiderModel } from '../../models/rider.model';
import { HorseModel } from '../../models/horse.model';
import { RiderService } from '../../services/rider.service';
import { HorseService } from '../../services/horse.service';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-rider-list',
  templateUrl: './rider-list.component.html',
  styleUrls: ['./rider-list.component.css']
})
export class RiderListComponent implements OnInit {
  local = LOCAL_TEXT;
  riders: RiderModel[] = [];
  horses: HorseModel[] = [];
  errorMessage = '';
  selectedRiderId: number | null = null;
  showDeleteConfirm = false;

  constructor(
    private riderService: RiderService,
    private horseService: HorseService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  async loadData(): Promise<void> {
    try {
      const [riders, horses] = await Promise.all([
        this.riderService.getRiders(),
        this.horseService.getHorses()
      ]);
      this.riders = riders.map(rider => ({
        ...rider,
        riderType: rider.riderType || this.getRiderTypeFromDob(rider.dob)
      }));
      if (this.selectedRiderId && !this.riders.find(rider => rider.id === this.selectedRiderId)) {
        this.selectedRiderId = null;
      }
      this.horses = horses;
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = this.local.riderLoadError;
      console.error('Load riders error', error);
    }
  }

  addNew(): void {
    this.router.navigate(['/rider/add']);
  }

  selectRider(rider: RiderModel): void {
    if (!rider.id) {
      return;
    }
    this.selectedRiderId = rider.id;
    this.errorMessage = '';
  }

  isSelected(rider: RiderModel): boolean {
    return Boolean(rider.id && rider.id === this.selectedRiderId);
  }

  get selectedRider(): RiderModel | undefined {
    return this.riders.find(rider => rider.id === this.selectedRiderId);
  }

  editSelectedRider(): void {
    if (!this.selectedRiderId) {
      this.errorMessage = this.local.selectRiderFirstError;
      return;
    }

    this.router.navigate(['/rider/edit', this.selectedRiderId]);
  }

  getHorseName(horseId?: number | null): string {
    if (!horseId) {
      return this.local.unassignedHorse;
    }
    const horse = this.horses.find(item => item.id === horseId);
    return horse?.name || this.local.unassignedHorse;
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

  getRiderTypeFromDob(dob: string): 'senior' | 'junior' {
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

  isJunior(rider: RiderModel): boolean {
    return (rider.riderType || this.getRiderTypeFromDob(rider.dob)) === 'junior';
  }

  riderTypeLabel(rider: RiderModel): string {
    return this.isJunior(rider) ? this.local.juniorTypeLabel : this.local.seniorTypeLabel;
  }

  openDeleteConfirm(): void {
    if (!this.selectedRiderId) {
      this.errorMessage = this.local.selectRiderFirstError;
      return;
    }

    this.showDeleteConfirm = true;
    this.errorMessage = '';
  }

  cancelDelete(): void {
    this.showDeleteConfirm = false;
  }

  async deleteSelectedRider(): Promise<void> {
    if (!this.selectedRiderId) {
      return;
    }

    try {
      await this.riderService.deleteRider(this.selectedRiderId);
      this.showDeleteConfirm = false;
      this.selectedRiderId = null;
      await this.loadData();
    } catch (error) {
      this.errorMessage = this.local.riderDeleteError;
      console.error('Delete rider error', error);
    }
  }
}
