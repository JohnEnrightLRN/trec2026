import { Injectable } from '@angular/core';
import { CanDeactivate } from '@angular/router';

export interface EventUnsavedChangesAware {
  canDiscardUnsavedChanges: () => boolean | Promise<boolean>;
}

@Injectable({
  providedIn: 'root'
})
export class PendingEventChangesGuard implements CanDeactivate<EventUnsavedChangesAware> {
  canDeactivate(component: EventUnsavedChangesAware): boolean | Promise<boolean> {
    return component?.canDiscardUnsavedChanges ? component.canDiscardUnsavedChanges() : true;
  }
}
