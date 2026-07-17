import { Injectable } from '@angular/core';
import { EventModel } from '../models/event.model';

@Injectable({
  providedIn: 'root'
})
export class EventService {
  async getEvents(): Promise<EventModel[]> {
    return window.electron.ipcRenderer.invoke('event:getAll');
  }

  async getEventById(id: number): Promise<EventModel | null> {
    return window.electron.ipcRenderer.invoke('event:getById', id);
  }

  async addEvent(event: EventModel): Promise<EventModel> {
    return window.electron.ipcRenderer.invoke('event:add', event);
  }

  async updateEvent(event: EventModel): Promise<EventModel> {
    return window.electron.ipcRenderer.invoke('event:update', event);
  }

  async deleteEvent(id: number): Promise<void> {
    return window.electron.ipcRenderer.invoke('event:delete', id);
  }
}
