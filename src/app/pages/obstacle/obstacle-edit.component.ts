import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ObstacleModel } from '../../models/obstacle.model';
import { ObstacleService } from '../../services/obstacle.service';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-obstacle-edit',
  templateUrl: './obstacle-edit.component.html',
  styleUrls: ['./obstacle-edit.component.css']
})
export class ObstacleEditComponent implements OnInit {
  local = LOCAL_TEXT;
  errorMessage = '';
  successMessage = '';
  loading = false;
  obstacleId: number | null = null;
  model: ObstacleModel = this.emptyObstacle();

  constructor(
    private obstacleService: ObstacleService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.obstacleId = Number(params['id']);
      this.loadObstacle();
    });
  }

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

  async loadObstacle(): Promise<void> {
    if (!this.obstacleId) {
      this.errorMessage = this.local.invalidObstacleId;
      return;
    }

    this.loading = true;
    try {
      const obstacles = await this.obstacleService.getObstacles();
      const obstacle = obstacles.find(item => item.id === this.obstacleId);

      if (obstacle) {
        this.model = { ...obstacle };
      } else {
        this.errorMessage = this.local.obstacleNotFound;
      }
    } catch (error) {
      this.errorMessage = this.local.obstacleLoadError;
      console.error('Load obstacle error', error);
    } finally {
      this.loading = false;
    }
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

    if (!this.obstacleId) {
      this.errorMessage = this.local.invalidObstacleId;
      return;
    }

    try {
      await this.obstacleService.updateObstacle(this.model);
      this.successMessage = this.local.obstacleUpdateSuccess;
      setTimeout(() => {
        this.router.navigate(['/obstacle']);
      }, 1500);
    } catch (error) {
      this.errorMessage = this.local.obstacleSaveError;
      console.error('Obstacle update error', error);
    }
  }

  goBack(): void {
    this.router.navigate(['/obstacle']);
  }
}
