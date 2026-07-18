import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { HorseComponent } from './pages/horse/horse.component';
import { HorseListComponent } from './pages/horse/horse-list.component';
import { HorseAddComponent } from './pages/horse/horse-add.component';
import { HorseEditComponent } from './pages/horse/horse-edit.component';
import { RiderComponent } from './pages/rider/rider.component';
import { RiderListComponent } from './pages/rider/rider-list.component';
import { RiderAddComponent } from './pages/rider/rider-add.component';
import { RiderEditComponent } from './pages/rider/rider-edit.component';
import { ObstacleComponent } from './pages/obstacle/obstacle.component';
import { ObstacleListComponent } from './pages/obstacle/obstacle-list.component';
import { ObstacleAddComponent } from './pages/obstacle/obstacle-add.component';
import { ObstacleEditComponent } from './pages/obstacle/obstacle-edit.component';
import { EventComponent } from './pages/event/event.component';
import { EventListComponent } from './pages/event/event-list.component';
import { EventAddComponent } from './pages/event/event-add.component';
import { EventEditComponent } from './pages/event/event-edit.component';
import { PendingEventChangesGuard } from './guards/pending-event-changes.guard';
import { EventScoresComponent } from './pages/event/scores/event-scores.component';
import { EventResultsComponent } from './pages/event/results/event-results.component';

const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'home', component: HomeComponent },
  {
    path: 'horse',
    component: HorseComponent,
    children: [
      { path: '', component: HorseListComponent },
      { path: 'add', component: HorseAddComponent },
      { path: 'edit/:id', component: HorseEditComponent }
    ]
  },
  {
    path: 'rider',
    component: RiderComponent,
    children: [
      { path: '', component: RiderListComponent },
      { path: 'add', component: RiderAddComponent },
      { path: 'edit/:id', component: RiderEditComponent }
    ]
  },
  {
    path: 'obstacle',
    component: ObstacleComponent,
    children: [
      { path: '', component: ObstacleListComponent },
      { path: 'add', component: ObstacleAddComponent },
      { path: 'edit/:id', component: ObstacleEditComponent }
    ]
  },
  {
    path: 'event',
    component: EventComponent,
    children: [
      { path: '', component: EventListComponent },
      { path: 'add', component: EventAddComponent, canDeactivate: [PendingEventChangesGuard] },
      { path: 'edit/:id', component: EventEditComponent, canDeactivate: [PendingEventChangesGuard] },
      { path: 'scores/:id', component: EventScoresComponent, canDeactivate: [PendingEventChangesGuard] },
      { path: 'results/:id', component: EventResultsComponent }
    ]
  },
  { path: '**', redirectTo: 'home' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
