import { Component } from '@angular/core';
import { LOCAL_TEXT } from './shared/localText';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = LOCAL_TEXT.appTitle;
  local = LOCAL_TEXT;
}
