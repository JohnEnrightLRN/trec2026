import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { ObstacleModel } from '../../models/obstacle.model';
import { ObstacleService } from '../../services/obstacle.service';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-obstacle-add',
  templateUrl: './obstacle-add.component.html',
  styleUrls: ['./obstacle-add.component.css']
})
export class ObstacleAddComponent {
  local = LOCAL_TEXT;
  errorMessage = '';
  successMessage = '';
  model: ObstacleModel = this.emptyObstacle();

  constructor(private obstacleService: ObstacleService, private router: Router) {}

  emptyObstacle(): ObstacleModel {
    return {
      name: '',
      description: '',
      scoreSheet: this.local.scoreSheetOption1
    };
  }

  get scoreSheetOptions(): string[] {
    return [
      this.local.scoreSheetOption1,
      this.local.scoreSheetOption2,
      this.local.scoreSheetOption3,
      this.local.scoreSheetOption4,
      this.local.scoreSheetOption5,
      this.local.scoreSheetOption6
    ];
  }

  validateModel(): boolean {
    return Boolean(this.model.name && this.model.description && this.model.scoreSheet);
  }

  async onSubmit(): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.validateModel()) {
      this.errorMessage = this.local.obstacleRequiredFieldsError;
      return;
    }

    try {
      await this.obstacleService.addObstacle(this.model);
      this.successMessage = this.local.obstacleSaveSuccess;
      this.resetForm();
      setTimeout(() => {
        this.router.navigate(['/obstacle']);
      }, 1500);
    } catch (error) {
      this.errorMessage = this.local.obstacleSaveError;
      console.error('Obstacle add error', error);
    }
  }

  resetForm(): void {
    this.model = this.emptyObstacle();
    this.errorMessage = '';
  }

  goBack(): void {
    this.router.navigate(['/obstacle']);
  }
}
