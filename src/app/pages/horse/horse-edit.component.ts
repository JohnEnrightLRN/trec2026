import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LOCAL_TEXT } from '../../shared/localText';
import { HorseModel } from '../../models/horse.model';
import { HorseService } from '../../services/horse.service';

@Component({
  selector: 'app-horse-edit',
  templateUrl: './horse-edit.component.html',
  styleUrls: ['./horse-edit.component.css']
})
export class HorseEditComponent implements OnInit {
  local = LOCAL_TEXT;
  errorMessage = '';
  successMessage = '';
  loading = false;
  model: HorseModel = this.emptyHorse();
  horseId: number | null = null;

  constructor(
    private horseService: HorseService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.horseId = Number(params['id']);
      this.loadHorse();
    });
  }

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

  async loadHorse(): Promise<void> {
    if (!this.horseId) {
      this.errorMessage = 'Invalid horse ID';
      return;
    }

    this.loading = true;
    try {
      const horses = await this.horseService.getHorses();
      const horse = horses.find(h => h.id === this.horseId);
      
      if (horse) {
        this.model = { ...horse };
      } else {
        this.errorMessage = 'Horse not found';
      }
    } catch (error) {
      this.errorMessage = 'Failed to load horse';
      console.error('Load horse error', error);
    } finally {
      this.loading = false;
    }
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

    if (!this.horseId) {
      this.errorMessage = 'Invalid horse ID';
      return;
    }

    try {
      await this.horseService.updateHorse(this.model);
      this.successMessage = `${this.model.name} updated successfully!`;
      setTimeout(() => {
        this.router.navigate(['/horse']);
      }, 1500);
    } catch (error) {
      this.errorMessage = this.local.saveError;
      console.error('Horse update error', error);
    }
  }

  goBack(): void {
    this.router.navigate(['/horse']);
  }
}
