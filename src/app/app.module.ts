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

@NgModule({
  declarations: [
    AppComponent,
    HomeComponent,
    HorseComponent,
    HorseListComponent,
    HorseAddComponent,
    HorseEditComponent,
    RiderComponent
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
