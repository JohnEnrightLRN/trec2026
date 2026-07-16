import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { RiderModel } from '../../models/rider.model';
import { HorseModel } from '../../models/horse.model';
import { RiderService } from '../../services/rider.service';
import { HorseService } from '../../services/horse.service';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-rider-edit',
  templateUrl: './rider-edit.component.html',
  styleUrls: ['./rider-edit.component.css']
})
export class RiderEditComponent implements OnInit {
  local = LOCAL_TEXT;
  horses: HorseModel[] = [];
  errorMessage = '';
  successMessage = '';
  loading = false;
  riderId: number | null = null;
  model: RiderModel = this.emptyRider();

  constructor(
    private riderService: RiderService,
    private horseService: HorseService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.riderId = Number(params['id']);
      this.loadData();
    });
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

  async loadData(): Promise<void> {
    if (!this.riderId) {
      this.errorMessage = this.local.invalidRiderId;
      return;
    }

    this.loading = true;
    try {
      const [riders, horses] = await Promise.all([
        this.riderService.getRiders(),
        this.horseService.getHorses()
      ]);
      this.horses = horses;
      const rider = riders.find(item => item.id === this.riderId);
      if (!rider) {
        this.errorMessage = this.local.riderNotFound;
      } else {
        this.model = {
          ...rider,
          riderType: rider.riderType || this.getRiderTypeFromDob(rider.dob),
          level: Number(rider.level) || 1,
          horseId: rider.horseId ?? null
        };
      }
    } catch (error) {
      this.errorMessage = this.local.riderLoadError;
      console.error('Load rider error', error);
    } finally {
      this.loading = false;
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

    if (!this.riderId) {
      this.errorMessage = this.local.invalidRiderId;
      return;
    }

    try {
      this.model.riderType = this.getRiderTypeFromDob(this.model.dob);
      await this.riderService.updateRider(this.model);
      this.successMessage = this.local.riderUpdateSuccess;
      setTimeout(() => {
        this.router.navigate(['/rider']);
      }, 1500);
    } catch (error) {
      this.errorMessage = this.local.riderSaveError;
      console.error('Rider update error', error);
    }
  }

  goBack(): void {
    this.router.navigate(['/rider']);
  }
}
