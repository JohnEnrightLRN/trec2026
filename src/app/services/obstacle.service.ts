import { Injectable } from '@angular/core';
import { ObstacleModel } from '../models/obstacle.model';

@Injectable({
  providedIn: 'root'
})
export class ObstacleService {
  async getObstacles(): Promise<ObstacleModel[]> {
    return window.electron.ipcRenderer.invoke('obstacle:getAll');
  }

  async addObstacle(obstacle: ObstacleModel): Promise<ObstacleModel> {
    return window.electron.ipcRenderer.invoke('obstacle:add', obstacle);
  }

  async updateObstacle(obstacle: ObstacleModel): Promise<ObstacleModel> {
    return window.electron.ipcRenderer.invoke('obstacle:update', obstacle);
  }

  async deleteObstacle(id: number): Promise<void> {
    return window.electron.ipcRenderer.invoke('obstacle:delete', id);
  }
}
