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
  { path: '**', redirectTo: 'home' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
