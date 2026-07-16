import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LOCAL_TEXT } from '../../shared/localText';
import { HorseModel } from '../../models/horse.model';
import { HorseService } from '../../services/horse.service';

@Component({
  selector: 'app-horse-list',
  templateUrl: './horse-list.component.html',
  styleUrls: ['./horse-list.component.css']
})
export class HorseListComponent implements OnInit {
  local = LOCAL_TEXT;
  horses: HorseModel[] = [];
  errorMessage = '';

  constructor(private horseService: HorseService, private router: Router) {}

  ngOnInit(): void {
    this.loadHorses();
  }

  async loadHorses(): Promise<void> {
    try {
      this.horses = await this.horseService.getHorses();
    } catch (error) {
      this.errorMessage = 'Failed to load horses';
      console.error('Load horses error', error);
    }
  }

  addNew(): void {
    this.router.navigate(['/horse/add']);
  }

  editHorse(horse: HorseModel): void {
    this.router.navigate(['/horse/edit', horse.id]);
  }

  async deleteHorse(horse: HorseModel): Promise<void> {
    if (!horse.id) {
      return;
    }

    if (confirm(`Are you sure you want to delete ${horse.name}?`)) {
      try {
        await this.horseService.deleteHorse(horse.id);
        await this.loadHorses();
        this.errorMessage = '';
      } catch (error) {
        this.errorMessage = 'Failed to delete horse';
        console.error('Delete horse error', error);
      }
    }
  }
}
