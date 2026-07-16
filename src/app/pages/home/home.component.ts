import { Component } from '@angular/core';
import { LOCAL_TEXT } from '../../shared/localText';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent {
  local = LOCAL_TEXT;
}
