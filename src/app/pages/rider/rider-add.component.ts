import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { RiderModel } from '../../models/rider.model';
import { HorseModel } from '../../models/horse.model';
import { RiderService } from '../../services/rider.service';
import { HorseService } from '../../services/horse.service';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-rider-add',
  templateUrl: './rider-add.component.html',
  styleUrls: ['./rider-add.component.css']
})
export class RiderAddComponent implements OnInit {
  local = LOCAL_TEXT;
  horses: HorseModel[] = [];
  errorMessage = '';
  successMessage = '';
  model: RiderModel = this.emptyRider();

  constructor(
    private riderService: RiderService,
    private horseService: HorseService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadHorses();
  }

  emptyRider(): RiderModel {
    return {
      name: '',
      dob: '',
      riderType: 'senior',
      level: 1,
      contactPhone: '',
      emergencyPhone: '',
      medicalConditions: '',
      image: '',
      horseId: null
    };
  }

  async loadHorses(): Promise<void> {
    try {
      this.horses = await this.horseService.getHorses();
    } catch (error) {
      this.errorMessage = this.local.riderHorseLoadError;
      console.error('Load horses for rider error', error);
    }
  }

  validateModel(): boolean {
    const levelValid = Number(this.model.level) >= 1 && Number(this.model.level) <= 4;
    return Boolean(
      this.model.name &&
      this.model.dob &&
      this.model.contactPhone &&
      this.model.emergencyPhone &&
      levelValid
    );
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0] ? input.files[0] : null;

    if (!file) {
      this.model.image = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.model.image = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  }

  removeImage(): void {
    this.model.image = '';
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

  async onSubmit(): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.validateModel()) {
      this.errorMessage = this.local.riderRequiredFieldsError;
      return;
    }

    try {
      this.model.riderType = this.getRiderTypeFromDob(this.model.dob);
      await this.riderService.addRider(this.model);
      this.successMessage = this.local.riderSaveSuccess;
      setTimeout(() => {
        this.router.navigate(['/rider']);
      }, 1500);
    } catch (error) {
      this.errorMessage = this.local.riderSaveError;
      console.error('Rider add error', error);
    }
  }

  resetForm(): void {
    this.model = this.emptyRider();
    this.errorMessage = '';
    this.successMessage = '';
  }

  goBack(): void {
    this.router.navigate(['/rider']);
  }
}
