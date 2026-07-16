import { Injectable } from '@angular/core';
import { RiderModel } from '../models/rider.model';

@Injectable({
  providedIn: 'root'
})
export class RiderService {
  async getRiders(): Promise<RiderModel[]> {
    return window.electron.ipcRenderer.invoke('rider:getAll');
  }

  async addRider(rider: RiderModel): Promise<RiderModel> {
    return window.electron.ipcRenderer.invoke('rider:add', rider);
  }

  async updateRider(rider: RiderModel): Promise<RiderModel> {
    return window.electron.ipcRenderer.invoke('rider:update', rider);
  }

  async deleteRider(id: number): Promise<void> {
    return window.electron.ipcRenderer.invoke('rider:delete', id);
  }
}
