import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { LOCAL_TEXT } from '../../shared/localText';
import { HorseModel } from '../../models/horse.model';
import { HorseService } from '../../services/horse.service';

@Component({
  selector: 'app-horse-add',
  templateUrl: './horse-add.component.html',
  styleUrls: ['./horse-add.component.css']
})
export class HorseAddComponent {
  local = LOCAL_TEXT;
  errorMessage = '';
  successMessage = '';
  model: HorseModel = this.emptyHorse();

  constructor(private horseService: HorseService, private router: Router) {}

  emptyHorse(): HorseModel {
    return {
      name: '',
      legalName: '',
      dob: '',
      height: '',
      color: '',
      medicalConditions: ''
    };
  }

  validateModel(): boolean {
    return Boolean(this.model.name && this.model.legalName && this.model.dob && this.model.height);
  }

  async onSubmit(): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.validateModel()) {
      this.errorMessage = this.local.requiredFieldsError;
      return;
    }

    try {
      await this.horseService.addHorse(this.model);
      this.successMessage = `${this.model.name} added successfully!`;
      this.resetForm();
      setTimeout(() => {
        this.router.navigate(['/horse']);
      }, 1500);
    } catch (error) {
      this.errorMessage = this.local.saveError;
      console.error('Horse add error', error);
    }
  }

  resetForm(): void {
    this.model = this.emptyHorse();
    this.errorMessage = '';
  }

  goBack(): void {
    this.router.navigate(['/horse']);
  }
}
