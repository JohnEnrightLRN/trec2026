import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { HomeComponent } from './pages/home/home.component';
import { HorseComponent } from './pages/horse/horse.component';
import { HorseListComponent } from './pages/horse/horse-list.component';
import { HorseAddComponent } from './pages/horse/horse-add.component';
import { HorseEditComponent } from './pages/horse/horse-edit.component';
import { RiderComponent } from './pages/rider/rider.component';
import { RiderListComponent } from './pages/rider/rider-list.component';
import { RiderAddComponent } from './pages/rider/rider-add.component';
import { RiderEditComponent } from './pages/rider/rider-edit.component';
import { DateYmdPipe } from './shared/date-ymd.pipe';
import { ObstacleComponent } from './pages/obstacle/obstacle.component';
import { ObstacleListComponent } from './pages/obstacle/obstacle-list.component';
import { ObstacleAddComponent } from './pages/obstacle/obstacle-add.component';
import { ObstacleEditComponent } from './pages/obstacle/obstacle-edit.component';
import { EventComponent } from './pages/event/event.component';
import { EventListComponent } from './pages/event/event-list.component';
import { EventAddComponent } from './pages/event/event-add.component';
import { EventEditComponent } from './pages/event/event-edit.component';
import { EventScoresComponent } from './pages/event/scores/event-scores.component';
import { EventResultsComponent } from './pages/event/results/event-results.component';

@NgModule({
  declarations: [
    AppComponent,
    HomeComponent,
    HorseComponent,
    HorseListComponent,
    HorseAddComponent,
    HorseEditComponent,
    RiderComponent,
    RiderListComponent,
    RiderAddComponent,
    RiderEditComponent,
    ObstacleComponent,
    ObstacleListComponent,
    ObstacleAddComponent,
    ObstacleEditComponent,
    EventComponent,
    EventListComponent,
    EventAddComponent,
    EventEditComponent,
    EventScoresComponent,
    EventResultsComponent,
    DateYmdPipe
  ],
  imports: [
    BrowserModule,
    FormsModule,
    AppRoutingModule
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule {}
