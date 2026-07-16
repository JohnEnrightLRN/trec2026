import { Injectable } from '@angular/core';
import { HorseModel } from '../models/horse.model';

@Injectable({
  providedIn: 'root'
})
export class HorseService {
  async getHorses(): Promise<HorseModel[]> {
    return window.electron.ipcRenderer.invoke('horse:getAll');
  }

  async addHorse(horse: HorseModel): Promise<HorseModel> {
    return window.electron.ipcRenderer.invoke('horse:add', horse);
  }

  async updateHorse(horse: HorseModel): Promise<HorseModel> {
    return window.electron.ipcRenderer.invoke('horse:update', horse);
  }

  async deleteHorse(id: number): Promise<void> {
    return window.electron.ipcRenderer.invoke('horse:delete', id);
  }
}
