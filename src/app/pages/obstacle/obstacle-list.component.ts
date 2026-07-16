import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ObstacleModel } from '../../models/obstacle.model';
import { ObstacleService } from '../../services/obstacle.service';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-obstacle-list',
  templateUrl: './obstacle-list.component.html',
  styleUrls: ['./obstacle-list.component.css']
})
export class ObstacleListComponent implements OnInit {
  local = LOCAL_TEXT;
  obstacles: ObstacleModel[] = [];
  errorMessage = '';
  selectedObstacleId: number | null = null;
  showDeleteConfirm = false;

  constructor(private obstacleService: ObstacleService, private router: Router) {}

  ngOnInit(): void {
    this.loadObstacles();
  }

  async loadObstacles(): Promise<void> {
    try {
      this.obstacles = await this.obstacleService.getObstacles();
      if (this.selectedObstacleId && !this.obstacles.find(obstacle => obstacle.id === this.selectedObstacleId)) {
        this.selectedObstacleId = null;
      }
      this.errorMessage = '';
    } catch (error) {
      this.errorMessage = this.local.obstacleLoadError;
      console.error('Load obstacles error', error);
    }
  }

  addNew(): void {
    this.router.navigate(['/obstacle/add']);
  }

  selectObstacle(obstacle: ObstacleModel): void {
    if (!obstacle.id) {
      return;
    }
    this.selectedObstacleId = obstacle.id;
    this.errorMessage = '';
  }

  isSelected(obstacle: ObstacleModel): boolean {
    return Boolean(obstacle.id && obstacle.id === this.selectedObstacleId);
  }

  get selectedObstacle(): ObstacleModel | undefined {
    return this.obstacles.find(obstacle => obstacle.id === this.selectedObstacleId);
  }

  editSelectedObstacle(): void {
    if (!this.selectedObstacleId) {
      this.errorMessage = this.local.selectObstacleFirstError;
      return;
    }
    this.router.navigate(['/obstacle/edit', this.selectedObstacleId]);
  }

  openDeleteConfirm(): void {
    if (!this.selectedObstacleId) {
      this.errorMessage = this.local.selectObstacleFirstError;
      return;
    }
    this.showDeleteConfirm = true;
    this.errorMessage = '';
  }

  cancelDelete(): void {
    this.showDeleteConfirm = false;
  }

  async deleteSelectedObstacle(): Promise<void> {
    if (!this.selectedObstacleId) {
      return;
    }

    try {
      await this.obstacleService.deleteObstacle(this.selectedObstacleId);
      this.showDeleteConfirm = false;
      this.selectedObstacleId = null;
      await this.loadObstacles();
    } catch (error) {
      this.errorMessage = this.local.obstacleDeleteError;
      console.error('Delete obstacle error', error);
    }
  }
}
