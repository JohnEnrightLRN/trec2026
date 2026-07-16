import { Component } from '@angular/core';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-rider',
  templateUrl: './rider.component.html',
  styleUrls: ['./rider.component.css']
})
export class RiderComponent {
  local = LOCAL_TEXT;
}
